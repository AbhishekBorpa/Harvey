import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { libraryItem } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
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

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = z.object({ kind: z.string().min(1), title: z.string().min(1), body: z.string().min(1) }).parse(request.body);
    const [row] = await db.insert(libraryItem).values({ workspaceId: session.workspaceId, kind: body.kind, title: body.title, body: body.body, publishedBy: session.userId }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.LIBRARY_ITEM_CREATED, resourceType: "library_item", resourceId: row.id, traceId } });
    return reply.status(201).send({ item: row, trace_id: traceId });
  });
};