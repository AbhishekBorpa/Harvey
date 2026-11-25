import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { userMemory } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { audit } from "@harvey/audit";
import crypto from "node:crypto";

export interface MemoryRoutesOptions {
  db: DbClient;
}

const createMemorySchema = z.object({
  category: z.enum(["drafting", "jurisdiction", "citation", "terminology", "formatting"]).optional().default("drafting"),
  content: z.string().trim().min(1).max(1000),
  enabled: z.boolean().optional().default(true),
});

const updateMemorySchema = z.object({
  category: z.enum(["drafting", "jurisdiction", "citation", "terminology", "formatting"]).optional(),
  content: z.string().trim().min(1).max(1000).optional(),
  enabled: z.boolean().optional(),
});

export const memoryRoutes: FastifyPluginAsync<MemoryRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db
      .select()
      .from(userMemory)
      .where(and(eq(userMemory.workspaceId, session.workspaceId), eq(userMemory.userId, session.userId)))
      .orderBy(desc(userMemory.createdAt));
    return reply.send({ memories: rows, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = createMemorySchema.parse(request.body);

    const [created] = await db
      .insert(userMemory)
      .values({
        workspaceId: session.workspaceId,
        userId: session.userId,
        category: body.category,
        content: body.content,
        enabled: body.enabled,
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "memory.created",
        resourceType: "user_memory",
        resourceId: created.id,
        traceId,
        payload: { category: created.category },
      },
    });

    return reply.status(201).send({ memory: created, trace_id: traceId });
  });

  fastify.patch<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = updateMemorySchema.parse(request.body);

    const [existing] = await db
      .select()
      .from(userMemory)
      .where(and(eq(userMemory.id, id), eq(userMemory.workspaceId, session.workspaceId), eq(userMemory.userId, session.userId)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Memory not found", 404, traceId);

    const [updated] = await db
      .update(userMemory)
      .set({
        ...(body.category !== undefined ? { category: body.category } : {}),
        ...(body.content !== undefined ? { content: body.content } : {}),
        ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(userMemory.id, id), eq(userMemory.userId, session.userId)))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "memory.updated",
        resourceType: "user_memory",
        resourceId: id,
        traceId,
        payload: { fields: Object.keys(body) },
      },
    });

    return reply.send({ memory: updated, trace_id: traceId });
  });

  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [deleted] = await db
      .delete(userMemory)
      .where(and(eq(userMemory.id, id), eq(userMemory.workspaceId, session.workspaceId), eq(userMemory.userId, session.userId)))
      .returning();
    if (!deleted) throw new AppError(ErrorCode.NOT_FOUND, "Memory not found", 404, traceId);

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "memory.deleted",
        resourceType: "user_memory",
        resourceId: id,
        traceId,
      },
    });

    return reply.send({ ok: true, trace_id: traceId });
  });
};
