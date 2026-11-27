import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, eq, inArray } from "drizzle-orm";
import { clientMatter, clientMatterWall, document, group, user } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit } from "@harvey/audit";
import crypto from "node:crypto";
import {
  createClientMatterSchema,
  importClientMattersSchema,
  addClientMatterWallSchema,
  tagDocumentsSchema,
} from "./client-matters.schemas";

export interface ClientMattersRoutesOptions { db: DbClient; }

export const clientMattersRoutes: FastifyPluginAsync<ClientMattersRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  async function requireAdmin(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    const [u] = await db.select().from(user).where(eq(user.id, session.userId));
    if (!u || !["owner", "admin"].includes(u.role)) {
      throw new AppError(ErrorCode.FORBIDDEN, "Admin role required", 403, request.id);
    }
    return session;
  }

  // GET /client-matters — list client matters with wall + document counts
  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const rows = await db.select().from(clientMatter)
      .where(eq(clientMatter.workspaceId, session.workspaceId))
      .orderBy(asc(clientMatter.client), asc(clientMatter.name));
    const result = await Promise.all(rows.map(async (cm) => {
      const [wallCount] = await db.select({ count: clientMatterWall.id }).from(clientMatterWall)
        .where(eq(clientMatterWall.clientMatterId, cm.id)).then((r) => [{ count: r.length }]);
      const [docCount] = await db.select({ id: document.id }).from(document)
        .where(and(eq(document.clientMatterId, cm.id), eq(document.workspaceId, session.workspaceId)))
        .then((r) => [{ id: r.length }]);
      return {
        ...cm,
        wall_count: wallCount.count,
        document_count: docCount.id,
      };
    }));
    return reply.send({ client_matters: result, trace_id: traceId });
  });

  // POST /client-matters — create a client matter
  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = createClientMatterSchema.parse(request.body);
    const [row] = await db.insert(clientMatter).values({
      workspaceId: session.workspaceId,
      client: body.client,
      name: body.name,
      number: body.number,
      source: body.source,
    }).returning();
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "client_matter.created",
        resourceType: "client_matter",
        resourceId: row.id,
        traceId,
        payload: { client: row.client, name: row.name, number: row.number, source: row.source },
      },
    });
    return reply.status(201).send({ client_matter: row, trace_id: traceId });
  });

  // POST /client-matters/import — upsert client matters by (client, name, number) for DMS name sync
  fastify.post("/import", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = importClientMattersSchema.parse(request.body);
    const existing = await db.select().from(clientMatter)
      .where(eq(clientMatter.workspaceId, session.workspaceId));
    const keyOf = (client: string, name: string, number?: string) =>
      `${client.toLowerCase()}::${name.toLowerCase()}::${(number ?? "").toLowerCase()}`;
    const byKey = new Map(existing.map((cm) => [keyOf(cm.client, cm.name, cm.number ?? undefined), cm]));
    let created = 0;
    let updated = 0;
    for (const item of body.matters) {
      const key = keyOf(item.client, item.name, item.number);
      const found = byKey.get(key);
      if (found) {
        await db.update(clientMatter).set({ source: item.source, updatedAt: new Date() })
          .where(eq(clientMatter.id, found.id));
        updated += 1;
      } else {
        const [row] = await db.insert(clientMatter).values({
          workspaceId: session.workspaceId,
          client: item.client,
          name: item.name,
          number: item.number,
          source: item.source,
        }).returning();
        byKey.set(key, row);
        created += 1;
      }
    }
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "client_matter.imported",
        resourceType: "client_matter",
        traceId,
        payload: { created, updated, source: body.matters[0]?.source },
      },
    });
    return reply.send({ created, updated, trace_id: traceId });
  });

  // GET /client-matters/:id — detail with walls and tagged documents
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);
    const [cm] = await db.select().from(clientMatter).where(and(
      eq(clientMatter.id, id),
      eq(clientMatter.workspaceId, session.workspaceId),
    ));
    if (!cm) throw new AppError(ErrorCode.NOT_FOUND, "Client matter not found", 404, traceId);
    const walls = await db.select().from(clientMatterWall).where(eq(clientMatterWall.clientMatterId, id));
    const taggedDocs = await db.select({ id: document.id, name: document.name, matterId: document.matterId })
      .from(document)
      .where(and(eq(document.clientMatterId, id), eq(document.workspaceId, session.workspaceId)));
    const wallsWithNames = await Promise.all(walls.map(async (w) => ({
      ...w,
      principal_name: w.principalType === "user"
        ? (await db.select({ name: user.name }).from(user).where(eq(user.id, w.principalId)))[0]?.name ?? w.principalId
        : (await db.select({ name: group.name }).from(group).where(eq(group.id, w.principalId)))[0]?.name ?? w.principalId,
    })));
    return reply.send({
      client_matter: cm,
      walls: wallsWithNames,
      documents: taggedDocs,
      trace_id: traceId,
    });
  });

  // POST /client-matters/:id/walls — place an ethical wall
  fastify.post<{ Params: { id: string } }>("/:id/walls", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = addClientMatterWallSchema.parse(request.body);
    const [cm] = await db.select().from(clientMatter).where(and(
      eq(clientMatter.id, id),
      eq(clientMatter.workspaceId, session.workspaceId),
    ));
    if (!cm) throw new AppError(ErrorCode.NOT_FOUND, "Client matter not found", 404, traceId);

    // Verify the principal belongs to this workspace (fail closed on cross-tenant ids)
    const principalExists = body.principal_type === "user"
      ? (await db.select({ id: user.id }).from(user).where(and(eq(user.id, body.principal_id), eq(user.workspaceId, session.workspaceId)))).length > 0
      : (await db.select({ id: group.id }).from(group).where(and(eq(group.id, body.principal_id), eq(group.workspaceId, session.workspaceId)))).length > 0;
    if (!principalExists) throw new AppError(ErrorCode.NOT_FOUND, "Principal not found", 404, traceId);

    const [existing] = await db.select().from(clientMatterWall).where(and(
      eq(clientMatterWall.clientMatterId, id),
      eq(clientMatterWall.principalType, body.principal_type),
      eq(clientMatterWall.principalId, body.principal_id),
    ));
    if (existing) throw new AppError(ErrorCode.CONFLICT, "Ethical wall already exists", 409, traceId);

    const [wall] = await db.insert(clientMatterWall).values({
      clientMatterId: id,
      workspaceId: session.workspaceId,
      principalType: body.principal_type,
      principalId: body.principal_id,
      reason: body.reason,
      createdBy: session.userId,
    }).returning();
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "client_matter.wall_added",
        resourceType: "client_matter_wall",
        resourceId: wall.id,
        traceId,
        payload: { client_matter_id: id, principal_type: body.principal_type, principal_id: body.principal_id, reason: body.reason },
      },
    });
    return reply.status(201).send({ wall, trace_id: traceId });
  });

  // DELETE /client-matters/:id/walls/:wallId — remove an ethical wall
  fastify.delete<{ Params: { id: string; wallId: string } }>("/:id/walls/:wallId", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);
    const wallId = z.string().uuid().parse(request.params.wallId);
    const [wall] = await db.select().from(clientMatterWall).where(and(
      eq(clientMatterWall.id, wallId),
      eq(clientMatterWall.clientMatterId, id),
      eq(clientMatterWall.workspaceId, session.workspaceId),
    ));
    if (!wall) throw new AppError(ErrorCode.NOT_FOUND, "Ethical wall not found", 404, traceId);
    await db.delete(clientMatterWall).where(eq(clientMatterWall.id, wallId));
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "client_matter.wall_removed",
        resourceType: "client_matter_wall",
        resourceId: wallId,
        traceId,
        payload: { client_matter_id: id, principal_type: wall.principalType, principal_id: wall.principalId },
      },
    });
    return reply.send({ ok: true, trace_id: traceId });
  });

  // POST /client-matters/:id/tag-documents — tag documents with this client matter
  fastify.post<{ Params: { id: string } }>("/:id/tag-documents", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = tagDocumentsSchema.parse(request.body);
    const [cm] = await db.select().from(clientMatter).where(and(
      eq(clientMatter.id, id),
      eq(clientMatter.workspaceId, session.workspaceId),
    ));
    if (!cm) throw new AppError(ErrorCode.NOT_FOUND, "Client matter not found", 404, traceId);

    const permitted = await db.select({ id: document.id }).from(document)
      .where(and(
        eq(document.workspaceId, session.workspaceId),
        inArray(document.id, body.document_ids),
      ));
    const permittedIds = new Set(permitted.map((d) => d.id));
    const tagIds = body.document_ids.filter((did) => permittedIds.has(did));
    if (tagIds.length > 0) {
      await db.update(document).set({ clientMatterId: id, updatedAt: new Date() })
        .where(and(eq(document.workspaceId, session.workspaceId), inArray(document.id, tagIds)));
    }
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "client_matter.documents_tagged",
        resourceType: "client_matter",
        resourceId: id,
        traceId,
        payload: { document_ids: tagIds, skipped: body.document_ids.length - tagIds.length },
      },
    });
    return reply.send({ tagged: tagIds.length, skipped: body.document_ids.length - tagIds.length, trace_id: traceId });
  });
};
