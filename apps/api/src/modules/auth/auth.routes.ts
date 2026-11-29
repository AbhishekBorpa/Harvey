import { FastifyPluginAsync } from "fastify";
import { eq, and, asc } from "drizzle-orm";
import { workspace, user, samlProvider } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import type { StubIdentity } from "@harvey/identity";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { sessionCreateSchema, updateMeSchema } from "./auth.schemas";
import {
  buildAuthnRequestUrl,
  buildSpMetadataXml,
  SamlValidationError,
  validateSamlResponse,
} from "./saml.service";

export interface AuthRoutesOptions {
  db: DbClient;
  identity: StubIdentity;
}

export const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (fastify, opts) => {
  const { db, identity } = opts;

  // Resolve the workspace to pin stub sessions to.
  // WORKSPACE_ID env wins; otherwise the first workspace (dev seed).
  async function defaultWorkspace() {
    if (process.env["WORKSPACE_ID"]) {
      const [ws] = await db
        .select()
        .from(workspace)
        .where(eq(workspace.id, process.env["WORKSPACE_ID"]));
      if (ws) return ws;
    }
    const [ws] = await db.select().from(workspace).orderBy(asc(workspace.createdAt)).limit(1);
    return ws ?? null;
  }

  fastify.get("/config", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    return reply.send({
      oidc: {
        configured: Boolean(process.env["OIDC_ISSUER"] && process.env["OIDC_CLIENT_ID"] && process.env["OIDC_CLIENT_SECRET"]),
        issuer: process.env["OIDC_ISSUER"] ? true : false,
      },
      scim: {
        configured: Boolean(process.env["SCIM_BEARER_TOKEN"]),
      },
      trace_id: traceId,
    });
  });

  fastify.get("/sso/start", async (request, reply) => {
    const issuer = process.env["OIDC_ISSUER"];
    const clientId = process.env["OIDC_CLIENT_ID"];
    const redirectUri = process.env["OIDC_REDIRECT_URI"];
    if (!issuer || !clientId || !redirectUri) {
      throw new AppError(ErrorCode.INTERNAL_ERROR, "OIDC is not configured", 503, request.id);
    }
    const discovery = await fetch(`${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`);
    if (!discovery.ok) throw new AppError(ErrorCode.INTERNAL_ERROR, "OIDC discovery unavailable", 503, request.id);
    const metadata = await discovery.json() as { authorization_endpoint?: string };
    if (!metadata.authorization_endpoint) throw new AppError(ErrorCode.INTERNAL_ERROR, "OIDC authorization endpoint unavailable", 503, request.id);
    const state = crypto.randomUUID();
    const nonce = crypto.randomUUID();
    reply.setCookie("oidc_state", state, { httpOnly: true, secure: process.env["NODE_ENV"] === "production", sameSite: "lax", path: "/", maxAge: 600 });
    reply.setCookie("oidc_nonce", nonce, { httpOnly: true, secure: process.env["NODE_ENV"] === "production", sameSite: "lax", path: "/", maxAge: 600 });
    const authUrl = new URL(metadata.authorization_endpoint);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("nonce", nonce);
    return reply.redirect(authUrl.toString());
  });

  fastify.get("/sso/callback", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const query = request.query as { code?: string; state?: string; error?: string };
    if (query.error) {
      throw new AppError(ErrorCode.UNAUTHORIZED, `OIDC error: ${query.error}`, 401, traceId);
    }
    if (!query.code || !query.state) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Missing code or state", 400, traceId);
    }
    const savedState = request.cookies["oidc_state"];
    const savedNonce = request.cookies["oidc_nonce"];
    if (!savedState || savedState !== query.state) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid OIDC state", 401, traceId);
    }

    const issuer = process.env["OIDC_ISSUER"]!;
    const clientId = process.env["OIDC_CLIENT_ID"]!;
    const clientSecret = process.env["OIDC_CLIENT_SECRET"]!;
    const redirectUri = process.env["OIDC_REDIRECT_URI"]!;

    const discovery = await fetch(`${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`);
    if (!discovery.ok) throw new AppError(ErrorCode.INTERNAL_ERROR, "OIDC discovery unavailable", 503, traceId);
    const metadata = await discovery.json() as { token_endpoint?: string; jwks_uri?: string };
    if (!metadata.token_endpoint || !metadata.jwks_uri) {
      throw new AppError(ErrorCode.INTERNAL_ERROR, "Invalid OIDC configuration", 503, traceId);
    }

    const tokenResponse = await fetch(metadata.token_endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: query.code,
        redirect_uri: redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    if (!tokenResponse.ok) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Failed to exchange authorization code", 401, traceId);
    }
    const tokens = await tokenResponse.json() as { id_token?: string };
    if (!tokens.id_token) throw new AppError(ErrorCode.UNAUTHORIZED, "Missing id_token in response", 401, traceId);

    const JWKS = createRemoteJWKSet(new URL(metadata.jwks_uri));
    const { payload } = await jwtVerify(tokens.id_token, JWKS, {
      issuer,
      audience: clientId,
    });
    if (savedNonce && payload["nonce"] !== savedNonce) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid OIDC nonce", 401, traceId);
    }

    const email = payload["email"] as string;
    const name = (payload["name"] as string) || email?.split("@")[0] || "User";
    const subject = payload.sub;
    if (!email || !subject) throw new AppError(ErrorCode.UNAUTHORIZED, "Missing claims in token", 401, traceId);

    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.INTERNAL_ERROR, "No workspace seeded", 500, traceId);

    let [dbUser] = await db
      .select()
      .from(user)
      .where(and(eq(user.workspaceId, ws.id), eq(user.idpSubject, subject)));

    if (!dbUser) {
      [dbUser] = await db
        .select()
        .from(user)
        .where(and(eq(user.workspaceId, ws.id), eq(user.email, email)));

      if (dbUser) {
        await db.update(user).set({ idpSubject: subject, updatedAt: new Date() }).where(eq(user.id, dbUser.id));
      } else {
        [dbUser] = await db
          .insert(user)
          .values({
            workspaceId: ws.id,
            email,
            name,
            status: "active",
            role: "member",
            idpSubject: subject,
          })
          .returning();
      }
    }

    const sessionId = await identity.createSession(dbUser.id, ws.id, ws.region);
    reply.setCookie("session", sessionId, {
      httpOnly: true,
      secure: process.env["NODE_ENV"] === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    reply.clearCookie("oidc_state", { path: "/" });
    reply.clearCookie("oidc_nonce", { path: "/" });
    await audit({
      db,
      logger,
      event: { workspaceId: ws.id, actorId: dbUser.id, action: AuditAction.SESSION_CREATED, resourceType: "session", traceId: request.id, payload: { auth: "oidc", subject } },
    });
    return reply.redirect(process.env["OIDC_APP_REDIRECT_URI"] ?? "http://localhost:3000/assistant");
  });

  fastify.post("/session", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const start = Date.now();

    // The stub IdP issues a session for any email it is given, so it must never
    // be reachable outside development. Production authenticates through OIDC
    // (/auth/sso/start → /auth/sso/callback); there is no fallback path.
    if (process.env["NODE_ENV"] === "production") {
      throw new AppError(
        ErrorCode.FORBIDDEN,
        "Stub authentication is disabled in production; use OIDC sign-in",
        403,
        traceId,
      );
    }

    try {
      const body = sessionCreateSchema.parse(request.body);

      const ws = await defaultWorkspace();
      if (!ws) {
        throw new AppError(ErrorCode.INTERNAL_ERROR, "No workspace seeded", 500, traceId);
      }

      // Stub IdP with JIT provisioning: one row per email in the dev workspace.
      // Role is derived from the email local part so dev accounts can exercise
      // the owner/admin/member dashboards: owner@…, admin@…, otherwise member.
      const localPart = body.email.split("@")[0].toLowerCase();
      const derivedRole =
        localPart.startsWith("owner") ? "owner" :
        localPart.startsWith("admin") ? "admin" :
        localPart.startsWith("client") ? "client" : "member";
      let [dbUser] = await db
        .select()
        .from(user)
        .where(eq(user.email, body.email));
      if (!dbUser) {
        [dbUser] = await db
          .insert(user)
          .values({
            workspaceId: ws.id,
            email: body.email,
            name: body.email.split("@")[0],
            status: "active",
            role: derivedRole,
            idpSubject: `stub|${body.email}`,
          })
          .returning();
        logger.info({ traceId, userId: dbUser.id, email: body.email, role: derivedRole }, "auth.jit_provisioned");
      } else if (dbUser.role !== derivedRole && (localPart.startsWith("owner") || localPart.startsWith("admin") || localPart.startsWith("client"))) {
        // Keep dev role in sync with the email prefix for owner/admin/client accounts.
        await db.update(user).set({ role: derivedRole, updatedAt: new Date() }).where(eq(user.id, dbUser.id));
        dbUser = { ...dbUser, role: derivedRole };
      }

      // Register the session with the identity store so middleware can resolve it.
      // Pin the session to the user's ACTUAL workspace (not always the first
      // seeded workspace) so cross-workspace isolation checks are correct.
      const sessionWorkspaceId = dbUser.workspaceId;
      const sessionWs = sessionWorkspaceId === ws.id
        ? ws
        : (await db.select().from(workspace).where(eq(workspace.id, sessionWorkspaceId)).limit(1))[0] ?? ws;
      const sessionId = await identity.createSession(dbUser.id, sessionWorkspaceId, sessionWs.region);

      reply.setCookie("session", sessionId, {
        httpOnly: true,
        secure: process.env["NODE_ENV"] === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });

      await audit({
        db,
        logger,
        event: {
          workspaceId: sessionWorkspaceId,
          actorId: dbUser.id,
          action: AuditAction.SESSION_CREATED,
          resourceType: "session",
          traceId,
          payload: { email: body.email },
        },
      });

      logger.info(
        { traceId, userId: dbUser.id, workspaceId: sessionWorkspaceId, durationMs: Date.now() - start },
        "auth.session.created",
      );

      return reply.send({ sessionId, traceId });
    } catch (err) {
      if (err instanceof AppError) throw err;
      logger.error({ err, traceId }, "auth.session.failed");
      throw new AppError(ErrorCode.INTERNAL_ERROR, "Failed to create session", 500, traceId);
    }
  });

  fastify.patch("/me", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, traceId);
    const body = updateMeSchema.parse(request.body);
    const [updated] = await db.update(user)
      .set({ name: body.name, updatedAt: new Date() })
      .where(eq(user.id, session.userId))
      .returning();
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.USER_UPDATED,
        resourceType: "user",
        resourceId: updated.id,
        traceId,
        payload: { name: body.name },
      },
    });
    return reply.send({
      userId: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role,
      workspaceId: session.workspaceId,
      region: session.region,
      traceId,
    });
  });

  fastify.get("/me", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = request.session;

    if (!session) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, traceId);
    }

    const [dbUser] = await db.select().from(user).where(eq(user.id, session.userId));
    if (!dbUser) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Unknown session user", 401, traceId);
    }
    const [ws] = await db.select().from(workspace).where(eq(workspace.id, session.workspaceId)).limit(1);

    return reply.send({
      userId: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role,
      workspaceId: session.workspaceId,
      workspaceName: ws?.name ?? "",
      region: session.region,
      traceId,
    });
  });

  // GET /auth/saml/metadata — SP metadata XML
  fastify.get("/saml/metadata", async (_request, reply) => {
    const appUrl = (process.env["APP_URL"] ?? "http://localhost:3000").replace(/\/$/, "");
    const xml = buildSpMetadataXml({
      entityId: `${appUrl}/auth/saml/metadata`,
      acsUrl: `${appUrl}/api/auth/saml/acs`,
    });
    reply.header("Content-Type", "application/samlmetadata+xml; charset=utf-8");
    return reply.send(xml);
  });

  // GET /auth/saml/login?workspace_id=... — redirect URL to IdP SSO
  fastify.get<{ Querystring: { workspace_id?: string } }>("/saml/login", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const workspaceId = request.query.workspace_id;
    if (!workspaceId) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "workspace_id is required", 400, traceId);
    }

    const [idp] = await db
      .select()
      .from(samlProvider)
      .where(and(eq(samlProvider.workspaceId, workspaceId), eq(samlProvider.enabled, true)));
    if (!idp) {
      throw new AppError(ErrorCode.NOT_FOUND, "SAML SSO is not enabled for this workspace", 404, traceId);
    }

    const appUrl = (process.env["APP_URL"] ?? "http://localhost:3000").replace(/\/$/, "");
    const redirectUrl = buildAuthnRequestUrl({
      ssoUrl: idp.ssoUrl,
      entityId: `${appUrl}/auth/saml/metadata`,
      acsUrl: `${appUrl}/api/auth/saml/acs`,
      relayState: workspaceId,
    });

    return reply.send({ redirect_url: redirectUrl, workspace_id: workspaceId });
  });

  // POST /auth/saml/acs — Assertion Consumer Service (validates SAMLResponse, JIT-provisions user, sets httpOnly session)
  fastify.post("/saml/acs", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const body = (request.body ?? {}) as { SAMLResponse?: string; RelayState?: string };
    const samlResponse = body.SAMLResponse;
    const workspaceId = body.RelayState;
    if (!samlResponse || !workspaceId) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "SAMLResponse and RelayState (workspace_id) are required", 400, traceId);
    }

    const [idp] = await db
      .select()
      .from(samlProvider)
      .where(and(eq(samlProvider.workspaceId, workspaceId), eq(samlProvider.enabled, true)));
    if (!idp) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "SAML SSO is not enabled for this workspace", 401, traceId);
    }

    const appUrl = (process.env["APP_URL"] ?? "http://localhost:3000").replace(/\/$/, "");
    let assertion;
    try {
      assertion = validateSamlResponse({
        samlResponseBase64: samlResponse,
        expectedIssuer: idp.entityId,
        expectedRecipient: `${appUrl}/api/auth/saml/acs`,
        certificatePem: idp.certificatePem,
      });
    } catch (err) {
      if (err instanceof SamlValidationError) {
        throw new AppError(ErrorCode.UNAUTHORIZED, err.message, 401, traceId);
      }
      throw err;
    }

    let [dbUser] = await db
      .select()
      .from(user)
      .where(and(eq(user.workspaceId, workspaceId), eq(user.email, assertion.email)));

    if (!dbUser) {
      [dbUser] = await db
        .insert(user)
        .values({
          workspaceId,
          email: assertion.email,
          name: assertion.name,
          status: "active",
          role: "member",
          idpSubject: `saml|${assertion.nameId}`,
        })
        .returning();
    }

    const [ws] = await db.select().from(workspace).where(eq(workspace.id, workspaceId)).limit(1);
    const sessionId = await identity.createSession(dbUser.id, workspaceId, ws?.region ?? "us");

    reply.setCookie("session", sessionId, {
      httpOnly: true,
      secure: process.env["NODE_ENV"] === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    await audit({
      db,
      logger,
      event: {
        workspaceId,
        actorId: dbUser.id,
        action: AuditAction.AUTH_SAML_LOGIN,
        resourceType: "user",
        resourceId: dbUser.id,
        traceId,
        payload: { issuer: assertion.issuer, email: assertion.email },
      },
    });

    return reply.send({ userId: dbUser.id, email: dbUser.email, workspaceId, traceId });
  });
};
