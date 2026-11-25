import { FastifyPluginAsync } from "fastify";
import type { StubIdentity } from "@harvey/identity";

export interface SessionMiddlewareOptions {
  identity: StubIdentity;
}

export const sessionMiddleware: FastifyPluginAsync<SessionMiddlewareOptions> = async (
  fastify,
  opts,
) => {
  fastify.addHook("preHandler", async (request, reply) => {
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
    session?: { userId: string; workspaceId: string; region: string; traceId: string; role: string };
  }
}
