import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import crypto from "node:crypto";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { search } from "@harvey/retrieval";
import { audit, AuditAction } from "@harvey/audit";

export interface RetrievalRoutesOptions {
  db: DbClient;
}

export const retrievalRoutes: FastifyPluginAsync<RetrievalRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = z.object({ query: z.string().min(1), matter_id: z.string().uuid().optional(), limit: z.number().int().min(1).max(50).optional() }).parse(request.body);

    const results = await search({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, matterId: body.matter_id, query: body.query, limit: body.limit });

    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.RETRIEVAL_QUERY, resourceType: "retrieval", traceId, payload: { query: body.query, matter_id: body.matter_id, hits: results.length } } });

    return reply.send({ results, trace_id: traceId });
  });
};