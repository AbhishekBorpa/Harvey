import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, eq } from "drizzle-orm";
import { reviewTable } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import crypto from "node:crypto";
import { can } from "@harvey/permissions";

export interface ReviewTablesRoutesOptions { db: DbClient; }

export const reviewTablesRoutes: FastifyPluginAsync<ReviewTablesRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;
  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(reviewTable).where(eq(reviewTable.workspaceId, session.workspaceId)).orderBy(asc(reviewTable.createdAt));
    return reply.send({ tables: rows, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = z.object({ name: z.string().min(1), matterId: z.string().uuid().optional(), columns: z.array(z.any()).optional(), rows: z.array(z.any()).optional() }).parse(request.body);
    if (body.matterId) {
      const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "read", resource: { type: "matter", id: body.matterId, workspaceId: session.workspaceId } });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }
    const [row] = await db.insert(reviewTable).values({ workspaceId: session.workspaceId, name: body.name, matterId: body.matterId, columns: body.columns ?? [], rows: body.rows ?? [], createdBy: session.userId }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.REVIEW_TABLE_CREATED, resourceType: "review_table", resourceId: row.id, traceId } });
    return reply.status(201).send({ table: row, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [row] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    if (row.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: row.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    }
    return reply.send({ table: row, trace_id: traceId });
  });

  fastify.patch<{ Params: { id: string }; Body: { name?: string; columns?: unknown[]; rows?: unknown[] } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [row] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    if (row.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "write",
        resource: { type: "matter", id: row.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    }
    const body = z.object({
      name: z.string().min(1).optional(),
      columns: z.array(z.any()).optional(),
      rows: z.array(z.any()).optional(),
    }).parse(request.body);
    const [updated] = await db.update(reviewTable).set({
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.columns !== undefined ? { columns: body.columns } : {}),
      ...(body.rows !== undefined ? { rows: body.rows } : {}),
      updatedAt: new Date(),
    }).where(eq(reviewTable.id, id)).returning();
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.REVIEW_TABLE_CREATED,
        resourceType: "review_table",
        resourceId: id,
        traceId,
        payload: { operation: "updated" },
      },
    });
    return reply.send({ table: updated, trace_id: traceId });
  });
};