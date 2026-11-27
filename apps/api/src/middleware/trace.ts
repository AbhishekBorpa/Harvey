import crypto from "node:crypto";
import { FastifyPluginAsync } from "fastify";
import { logger } from "@harvey/shared";

const TRACEPARENT_RE = /^00-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}$/i;

export function extractTraceContext(headers: Record<string, string | string[] | undefined>): {
  traceId: string;
  traceparent: string;
} {
  const rawTraceparent = Array.isArray(headers["traceparent"])
    ? headers["traceparent"][0]
    : headers["traceparent"];
  const rawTraceId = Array.isArray(headers["x-trace-id"])
    ? headers["x-trace-id"][0]
    : headers["x-trace-id"];

  const tpMatch = rawTraceparent?.match(TRACEPARENT_RE);
  if (tpMatch) {
    return {
      traceId: rawTraceId || tpMatch[1]!,
      traceparent: rawTraceparent!,
    };
  }

  const traceId = rawTraceId || crypto.randomUUID();
  const hexTrace = traceId.replace(/-/g, "").padEnd(32, "0").slice(0, 32);
  const spanId = crypto.randomBytes(8).toString("hex");
  return {
    traceId,
    traceparent: `00-${hexTrace}-${spanId}-01`,
  };
}

export const traceMiddleware: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", async (request, reply) => {
    const { traceId, traceparent } = extractTraceContext(request.headers);
    request.id = traceId;
    (request as { traceStartMs?: number }).traceStartMs = performance.now();
    reply.header("x-trace-id", traceId);
    reply.header("traceparent", traceparent);
  });

  fastify.addHook("onResponse", async (request, reply) => {
    const startMs = (request as { traceStartMs?: number }).traceStartMs;
    const durationMs = startMs !== undefined ? Math.round((performance.now() - startMs) * 100) / 100 : undefined;
    logger.info(
      {
        traceId: request.id,
        method: request.method,
        url: request.url,
        statusCode: reply.statusCode,
        durationMs,
      },
      "http.request.completed",
    );
  });
};
