import { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and, asc } from "drizzle-orm";
import { workspace, user } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import type { StubIdentity } from "@harvey/identity";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { createRemoteJWKSet, jwtVerify } from "jose";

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
    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: "openid email profile",
      state,
      nonce,
    });
    return reply.redirect(`${metadata.authorization_endpoint}?${params.toString()}`);
  });

  fastify.get<{ Querystring: { code?: string; state?: string } }>("/sso/callback", async (request, reply) => {
    const issuer = process.env["OIDC_ISSUER"];
    const clientId = process.env["OIDC_CLIENT_ID"];
    const clientSecret = process.env["OIDC_CLIENT_SECRET"];
    const redirectUri = process.env["OIDC_REDIRECT_URI"];
    if (!issuer || !clientId || !clientSecret || !redirectUri) {
      throw new AppError(ErrorCode.INTERNAL_ERROR, "OIDC is not configured", 503, request.id);
    }
    if (!request.query.code || !request.query.state || request.cookies["oidc_state"] !== request.query.state) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid OIDC state", 401, request.id);
    }
    const nonce = request.cookies["oidc_nonce"];
    const discoveryResponse = await fetch(`${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`);
    if (!discoveryResponse.ok) throw new AppError(ErrorCode.INTERNAL_ERROR, "OIDC discovery unavailable", 503, request.id);
    const metadata = await discoveryResponse.json() as {
      token_endpoint?: string;
      jwks_uri?: string;
    };
    if (!metadata.token_endpoint || !metadata.jwks_uri) {
      throw new AppError(ErrorCode.INTERNAL_ERROR, "OIDC metadata incomplete", 503, request.id);
    }
    const tokenResponse = await fetch(metadata.token_endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: request.query.code,
        redirect_uri: redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    if (!tokenResponse.ok) throw new AppError(ErrorCode.UNAUTHORIZED, "OIDC code exchange failed", 401, request.id);
    const tokens = await tokenResponse.json() as { id_token?: string };
    if (!tokens.id_token) throw new AppError(ErrorCode.UNAUTHORIZED, "OIDC id_token missing", 401, request.id);
    const JWKS = createRemoteJWKSet(new URL(metadata.jwks_uri));
    const { payload } = await jwtVerify(tokens.id_token, JWKS, {
      issuer,
      audience: clientId,
    });
    if (nonce && payload["nonce"] !== nonce) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid OIDC nonce", 401, request.id);
    }
    const email = typeof payload["email"] === "string" ? payload["email"] : null;
    const subject = typeof payload.sub === "string" ? payload.sub : null;
    if (!email || !subject) throw new AppError(ErrorCode.UNAUTHORIZED, "OIDC identity incomplete", 401, request.id);

    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.INTERNAL_ERROR, "No workspace configured", 500, request.id);
    let [dbUser] = await db.select().from(user).where(and(eq(user.workspaceId, ws.id), eq(user.email, email)));
    if (!dbUser) {
      [dbUser] = await db.insert(user).values({
        workspaceId: ws.id,
        email,
        name: typeof payload["name"] === "string" ? payload["name"] : email.split("@")[0],
        status: "active",
        idpSubject: subject,
      }).returning();
    } else if (dbUser.idpSubject !== subject) {
      await db.update(user).set({ idpSubject: subject, updatedAt: new Date() }).where(eq(user.id, dbUser.id));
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

    try {
      const body = z.object({ email: z.string().email() }).parse(request.body);

      const ws = await defaultWorkspace();
      if (!ws) {
        throw new AppError(ErrorCode.INTERNAL_ERROR, "No workspace seeded", 500, traceId);
      }

      // Stub IdP with JIT provisioning: one row per email in the dev workspace.
      let [dbUser] = await db
        .select()
        .from(user)
        .where(and(eq(user.workspaceId, ws.id), eq(user.email, body.email)));
      if (!dbUser) {
        [dbUser] = await db
          .insert(user)
          .values({
            workspaceId: ws.id,
            email: body.email,
            name: body.email.split("@")[0],
            status: "active",
            idpSubject: `stub|${body.email}`,
          })
          .returning();
        logger.info({ traceId, userId: dbUser.id, email: body.email }, "auth.jit_provisioned");
      }

      // Register the session with the identity store so middleware can resolve it.
      const sessionId = await identity.createSession(dbUser.id, ws.id, ws.region);

      reply.setCookie("session", sessionId, {
        httpOnly: true,
        secure: false, // true in prod
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });

      await audit({
        db,
        logger,
        event: {
          workspaceId: ws.id,
          actorId: dbUser.id,
          action: AuditAction.SESSION_CREATED,
          resourceType: "session",
          traceId,
          payload: { email: body.email },
        },
      });

      logger.info(
        { traceId, userId: dbUser.id, workspaceId: ws.id, durationMs: Date.now() - start },
        "auth.session.created",
      );

      return reply.send({ sessionId, traceId });
    } catch (err) {
      if (err instanceof AppError) throw err;
      logger.error({ err, traceId }, "auth.session.failed");
      throw new AppError(ErrorCode.INTERNAL_ERROR, "Failed to create session", 500, traceId);
    }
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

    return reply.send({
      userId: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      workspaceId: session.workspaceId,
      region: session.region,
      traceId,
    });
  });
};
