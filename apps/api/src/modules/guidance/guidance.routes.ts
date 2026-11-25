import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { guidanceRule } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { createGuidanceSchema, updateGuidanceSchema } from "./guidance.schemas";
import crypto from "node:crypto";

export interface GuidanceRoutesOptions { db: DbClient; }

export const guidanceRoutes: FastifyPluginAsync<GuidanceRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;
  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  function requireAdminOrOwner(request: FastifyRequest) {
    const session = requireSession(request);
    if (!["owner", "admin"].includes(session.role)) {
      throw new AppError(ErrorCode.FORBIDDEN, "Only admins and workspace owners can manage guidance rules", 403, request.id);
    }
    return session;
  }

  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(guidanceRule).where(eq(guidanceRule.workspaceId, session.workspaceId)).orderBy(asc(guidanceRule.createdAt));
    return reply.send({ rules: rows, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [row] = await db.select().from(guidanceRule).where(and(
      eq(guidanceRule.id, id),
      eq(guidanceRule.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Guidance rule not found", 404, traceId);
    return reply.send({ rule: row, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireAdminOrOwner(request);
    const body = createGuidanceSchema.parse(request.body);
    const [row] = await db.insert(guidanceRule).values({
      workspaceId: session.workspaceId,
      title: body.title,
      body: body.body,
      enabled: body.enabled ?? true,
    }).returning();
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.GUIDANCE_RULE_CREATED,
        resourceType: "guidance_rule",
        resourceId: row.id,
        traceId,
        payload: { title: row.title, enabled: row.enabled },
      },
    });
    return reply.status(201).send({ rule: row, trace_id: traceId });
  });

  fastify.patch<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireAdminOrOwner(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = updateGuidanceSchema.parse(request.body);

    const [row] = await db.select().from(guidanceRule).where(and(
      eq(guidanceRule.id, id),
      eq(guidanceRule.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Guidance rule not found", 404, traceId);

    const [updated] = await db.update(guidanceRule).set({
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.body !== undefined ? { body: body.body } : {}),
      ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
    }).where(and(
      eq(guidanceRule.id, id),
      eq(guidanceRule.workspaceId, session.workspaceId),
    )).returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.GUIDANCE_RULE_UPDATED,
        resourceType: "guidance_rule",
        resourceId: id,
        traceId,
        payload: { changes: body },
      },
    });

    return reply.send({ rule: updated, trace_id: traceId });
  });

  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireAdminOrOwner(request);
    const id = z.string().uuid().parse(request.params.id);

    const [row] = await db.select().from(guidanceRule).where(and(
      eq(guidanceRule.id, id),
      eq(guidanceRule.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Guidance rule not found", 404, traceId);

    await db.delete(guidanceRule).where(and(
      eq(guidanceRule.id, id),
      eq(guidanceRule.workspaceId, session.workspaceId),
    ));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.GUIDANCE_RULE_DELETED,
        resourceType: "guidance_rule",
        resourceId: id,
        traceId,
        payload: { title: row.title },
      },
    });

    return reply.send({ ok: true, trace_id: traceId });
  });
};
