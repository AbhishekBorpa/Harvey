import { FastifyPluginAsync } from "fastify";

export const policyMiddleware: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", async (request, reply) => {
    // Coarse entitlement gate — replaced by fine-grained permissions in M4
    // Fail closed: if no session on protected routes, reject
    const protectedRoutes = ["/matters", "/threads", "/documents"];
    const isProtected = protectedRoutes.some((r) => request.routerPath?.startsWith(r));
    if (isProtected && !request.session) {
      return reply.status(401).send({ error: { code: "unauthorized", message: "No session", trace_id: request.id } });
    }
  });
};
