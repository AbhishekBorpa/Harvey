import { FastifyPluginAsync } from "fastify";

export const traceMiddleware: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", async (request, reply) => {
    // Trace id on every request — also lands in audit_event.trace_id
    const traceId = request.headers["x-trace-id"] as string || crypto.randomUUID();
    request.id = traceId;
    reply.header("x-trace-id", traceId);
  });
};
