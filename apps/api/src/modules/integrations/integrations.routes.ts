import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import crypto from "node:crypto";
import { oauthConnection } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { OAuthConfigError } from "./oauth-crypto";
import {
  buildAuthorizeUrl,
  exchangeCodeAndSave,
  getValidOAuthToken,
  OAuthTokenError,
} from "./oauth.service";
import { buildWordAddinManifest, searchMicrosoftMail } from "./graph-and-google.clients";

export interface IntegrationsRoutesOptions {
  db: DbClient;
}

const providerEnum = z.enum(["microsoft365", "google"]);
const scopeEnum = z.enum(["user", "workspace"]);

export const integrationsRoutes: FastifyPluginAsync<IntegrationsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /integrations/oauth/:provider/authorize?scope=user|workspace
  fastify.get<{ Params: { provider: string }; Querystring: { scope?: string } }>(
    "/oauth/:provider/authorize",
    async (request) => {
      const traceId = request.id ?? crypto.randomUUID();
      const session = requireSession(request);
      const provider = providerEnum.parse(request.params.provider);
      const scope = scopeEnum.parse(request.query.scope ?? "user");

      if (scope === "workspace" && session.role !== "owner" && session.role !== "admin") {
        throw new AppError(
          ErrorCode.FORBIDDEN,
          "Admin or owner role required for workspace-level OAuth connections",
          403,
          traceId,
        );
      }

      try {
        const authorizeUrl = buildAuthorizeUrl({
          provider,
          workspaceId: session.workspaceId,
          userId: session.userId,
          scope,
        });
        return { authorize_url: authorizeUrl, provider, scope };
      } catch (err) {
        if (err instanceof OAuthConfigError) {
          throw new AppError(ErrorCode.VALIDATION_ERROR, err.message, 422, traceId);
        }
        throw err;
      }
    },
  );

  // GET /integrations/oauth/:provider/callback
  fastify.get<{ Params: { provider: string }; Querystring: { code?: string; state?: string } }>(
    "/oauth/:provider/callback",
    async (request) => {
      const traceId = request.id ?? crypto.randomUUID();
      const provider = providerEnum.parse(request.params.provider);
      const code = request.query.code;
      const state = request.query.state;
      if (!code || !state) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, "Missing code or state", 400, traceId);
      }

      try {
        return await exchangeCodeAndSave({ db, provider, code, state, traceId });
      } catch (err) {
        if (err instanceof OAuthConfigError || err instanceof OAuthTokenError) {
          throw new AppError(ErrorCode.VALIDATION_ERROR, err.message, 422, traceId);
        }
        throw new AppError(
          ErrorCode.UNAUTHORIZED,
          err instanceof Error ? err.message : "OAuth callback failed",
          401,
          traceId,
        );
      }
    },
  );

  // GET /integrations/oauth/connections
  fastify.get("/oauth/connections", async (request) => {
    const session = requireSession(request);
    const rows = await db
      .select({
        id: oauthConnection.id,
        provider: oauthConnection.provider,
        scope: oauthConnection.scope,
        scopes: oauthConnection.scopes,
        expiresAt: oauthConnection.expiresAt,
        externalAccountEmail: oauthConnection.externalAccountEmail,
        updatedAt: oauthConnection.updatedAt,
      })
      .from(oauthConnection)
      .where(
        and(
          eq(oauthConnection.workspaceId, session.workspaceId),
          isNull(oauthConnection.deletedAt),
          or(
            and(eq(oauthConnection.scope, "user"), eq(oauthConnection.userId, session.userId)),
            eq(oauthConnection.scope, "workspace"),
          ),
        ),
      );

    return {
      connections: rows.map((r) => ({
        id: r.id,
        provider: r.provider,
        scope: r.scope,
        scopes: r.scopes,
        expires_at: r.expiresAt ? r.expiresAt.toISOString() : null,
        external_account_email: r.externalAccountEmail,
        updated_at: r.updatedAt.toISOString(),
      })),
    };
  });

  // DELETE /integrations/oauth/:provider?scope=user|workspace
  fastify.delete<{ Params: { provider: string }; Querystring: { scope?: string } }>(
    "/oauth/:provider",
    async (request) => {
      const traceId = request.id ?? crypto.randomUUID();
      const session = requireSession(request);
      const provider = providerEnum.parse(request.params.provider);
      const scope = scopeEnum.parse(request.query.scope ?? "user");

      if (scope === "workspace" && session.role !== "owner" && session.role !== "admin") {
        throw new AppError(ErrorCode.FORBIDDEN, "Admin or owner role required", 403, traceId);
      }

      const conds = [
        eq(oauthConnection.workspaceId, session.workspaceId),
        eq(oauthConnection.provider, provider),
        eq(oauthConnection.scope, scope),
        isNull(oauthConnection.deletedAt),
      ];
      if (scope === "user") {
        conds.push(eq(oauthConnection.userId, session.userId));
      }

      await db.update(oauthConnection).set({ deletedAt: new Date() }).where(and(...conds));

      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.OAUTH_REVOKED,
          resourceType: "oauth_connection",
          traceId,
          payload: { provider, scope },
        },
      });

      return { revoked: true, provider, scope };
    },
  );

  // GET /integrations/microsoft365/mail?q=...
  fastify.get<{ Querystring: { q?: string } }>("/microsoft365/mail", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const q = (request.query.q ?? "").trim();
    if (!q) return { messages: [] };

    const token = await getValidOAuthToken({
      db,
      workspaceId: session.workspaceId,
      userId: session.userId,
      provider: "microsoft365",
      allowWorkspaceFallback: false,
      traceId,
    });
    if (!token) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Connect Microsoft 365 account to search Outlook mail", 422, traceId);
    }
    const messages = await searchMicrosoftMail(token, q);
    return { messages };
  });

  // GET /integrations/microsoft365/word-manifest.xml
  fastify.get("/microsoft365/word-manifest.xml", async (_request, reply) => {
    const appUrl = process.env["APP_URL"] ?? "http://localhost:3000";
    reply.header("Content-Type", "application/xml; charset=utf-8");
    return buildWordAddinManifest(appUrl);
  });
};
