import { FastifyPluginAsync } from "fastify";
import type { DbClient } from "@harvey/db";
import type { StubIdentity } from "@harvey/identity";
import { API_KEY_PREFIX, resolveApiKeySession } from "../modules/auth/api-keys.service";

export interface SessionMiddlewareOptions {
  identity: StubIdentity;
  db?: DbClient;
}

export const sessionMiddleware: FastifyPluginAsync<SessionMiddlewareOptions> = async (
  fastify,
  opts,
) => {
  fastify.addHook("preHandler", async (request, reply) => {
    const authHeader = request.headers["authorization"];
    if (opts.db && typeof authHeader === "string" && authHeader.startsWith(`Bearer ${API_KEY_PREFIX}`)) {
      const rawKey = authHeader.slice("Bearer ".length).trim();
      const apiSession = await resolveApiKeySession({
        db: opts.db,
        rawKey,
        traceId: request.id,
      });
      if (apiSession) {
        request.session = apiSession;
        return;
      }
    }

    const sessionId = request.cookies?.["session"];
    if (sessionId) {
      const session = await opts.identity.getSession(sessionId);
      if (session) {
        request.session = session;
        // Pin workspace + region for the request
        request.log.info(
          { workspaceId: session.workspaceId, region: session.region },
          "session.pinned",
        );
      } else {
        reply.clearCookie("session", { path: "/" });
      }
    }
  });
};

declare module "fastify" {
  interface FastifyRequest {
    session?: {
      userId: string;
      workspaceId: string;
      region: string;
      traceId: string;
      role: string;
      apiKeyId?: string;
      apiKeyScopes?: string[];
    };
  }
}
