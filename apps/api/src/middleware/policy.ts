import { FastifyPluginAsync } from "fastify";

export const policyMiddleware: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", async (request, reply) => {
    const protectedRoutes = ["/matters", "/threads", "/documents"];
    const isProtected = protectedRoutes.some((r) => request.routerPath?.startsWith(r));
    if (isProtected && !request.session) {
      return reply.status(401).send({ error: { code: "unauthorized", message: "No session", trace_id: request.id } });
    }

    if (request.session?.role !== "guest") return;
    const guestRoutes = ["/auth/me", "/spaces", "/matters", "/documents", "/drafts", "/retrieval"];
    const allowed = guestRoutes.some((prefix) =>
      request.routerPath === prefix || request.routerPath?.startsWith(`${prefix}/`) || request.routerPath?.startsWith(`${prefix}?`),
    );
    const guestCannotCreateWorkspaceResources =
      (request.method === "POST" && request.routerPath === "/matters/") ||
      (request.method === "POST" && request.routerPath === "/spaces/");
    if (!allowed || guestCannotCreateWorkspaceResources) {
      return reply.status(403).send({
        error: {
          code: "forbidden",
          message: "This account can only access resources shared with it",
          trace_id: request.id,
        },
      });
    }
  });
};
