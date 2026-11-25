import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { libraryItem } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { createLibraryEntrySchema, updateLibraryEntrySchema } from "./library.schemas";
import crypto from "node:crypto";

export interface LibraryRoutesOptions { db: DbClient; }

export const libraryRoutes: FastifyPluginAsync<LibraryRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;
  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(libraryItem).where(eq(libraryItem.workspaceId, session.workspaceId)).orderBy(asc(libraryItem.createdAt));
    return reply.send({ items: rows, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [row] = await db.select().from(libraryItem).where(and(
      eq(libraryItem.id, id),
      eq(libraryItem.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Library item not found", 404, traceId);
    return reply.send({ item: row, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = createLibraryEntrySchema.parse(request.body);
    const [row] = await db.insert(libraryItem).values({
      workspaceId: session.workspaceId,
      kind: body.kind,
      title: body.title,
      body: body.body,
      publishedBy: session.userId,
    }).returning();
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.LIBRARY_ITEM_CREATED,
        resourceType: "library_item",
        resourceId: row.id,
        traceId,
        payload: { kind: row.kind, title: row.title },
      },
    });
    return reply.status(201).send({ item: row, trace_id: traceId });
  });

  fastify.patch<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = updateLibraryEntrySchema.parse(request.body);

    const [row] = await db.select().from(libraryItem).where(and(
      eq(libraryItem.id, id),
      eq(libraryItem.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Library item not found", 404, traceId);

    const isCreator = row.publishedBy === session.userId;
    const isAdmin = ["owner", "admin"].includes(session.role);
    if (!isCreator && !isAdmin) {
      throw new AppError(ErrorCode.NOT_FOUND, "Library item not found", 404, traceId);
    }

    const [updated] = await db.update(libraryItem).set({
      ...(body.kind !== undefined ? { kind: body.kind } : {}),
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.body !== undefined ? { body: body.body } : {}),
      updatedAt: new Date(),
    }).where(and(
      eq(libraryItem.id, id),
      eq(libraryItem.workspaceId, session.workspaceId),
    )).returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.LIBRARY_ITEM_UPDATED,
        resourceType: "library_item",
        resourceId: id,
        traceId,
        payload: { changes: body },
      },
    });

    return reply.send({ item: updated, trace_id: traceId });
  });

  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [row] = await db.select().from(libraryItem).where(and(
      eq(libraryItem.id, id),
      eq(libraryItem.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Library item not found", 404, traceId);

    const isCreator = row.publishedBy === session.userId;
    const isAdmin = ["owner", "admin"].includes(session.role);
    if (!isCreator && !isAdmin) {
      throw new AppError(ErrorCode.NOT_FOUND, "Library item not found", 404, traceId);
    }

    await db.delete(libraryItem).where(and(
      eq(libraryItem.id, id),
      eq(libraryItem.workspaceId, session.workspaceId),
    ));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.LIBRARY_ITEM_DELETED,
        resourceType: "library_item",
        resourceId: id,
        traceId,
        payload: { title: row.title, kind: row.kind },
      },
    });

    return reply.send({ ok: true, trace_id: traceId });
  });
};
