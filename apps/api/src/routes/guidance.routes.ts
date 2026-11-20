import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { guidanceRule } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import crypto from "node:crypto";

export interface GuidanceRoutesOptions { db: DbClient; }

export const guidanceRoutes: FastifyPluginAsync<GuidanceRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;
  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(guidanceRule).where(eq(guidanceRule.workspaceId, session.workspaceId)).orderBy(asc(guidanceRule.createdAt));
    return reply.send({ rules: rows, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = z.object({ title: z.string().min(1), body: z.string().min(1), enabled: z.boolean().optional() }).parse(request.body);
    const [row] = await db.insert(guidanceRule).values({ workspaceId: session.workspaceId, title: body.title, body: body.body, enabled: body.enabled ?? true }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.GUIDANCE_RULE_CREATED, resourceType: "guidance_rule", resourceId: row.id, traceId } });
    return reply.status(201).send({ rule: row, trace_id: traceId });
  });
};