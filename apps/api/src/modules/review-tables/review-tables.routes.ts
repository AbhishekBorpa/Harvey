import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { document, exportRecord, reviewTable, reviewTableChange, reviewTableExtraction } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import {
  createReviewTableSchema,
  updateReviewTableSchema,
  exportReviewTableSchema,
  verifyReviewTableCellSchema,
  bulkReviewTableCellSchema,
} from "./review-tables.schemas";
import crypto from "node:crypto";
import { can, filter } from "@harvey/permissions";
import { suggestReviewTableColumns } from "./suggest-columns";
import { Queue } from "bullmq";
import IORedis from "ioredis";

export interface ReviewTablesRoutesOptions { db: DbClient; }

export const reviewTablesRoutes: FastifyPluginAsync<ReviewTablesRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;
  let queueConnection: IORedis | undefined;
  let extractionQueue: Queue | undefined;
  const getExtractionQueue = () => {
    queueConnection ??= new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
    extractionQueue ??= new Queue("extract-review-table", { connection: queueConnection });
    return extractionQueue;
  };
  fastify.addHook("onClose", async () => {
    if (extractionQueue) await extractionQueue.close();
    if (queueConnection) await queueConnection.quit();
  });

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const permittedMatterIds = await filter({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      resourceType: "matter",
      resourceIds: [],
      action: "read",
    });
    const matterScope = permittedMatterIds.length
      ? or(isNull(reviewTable.matterId), inArray(reviewTable.matterId, permittedMatterIds))
      : isNull(reviewTable.matterId);
    const rows = await db.select().from(reviewTable).where(and(
      eq(reviewTable.workspaceId, session.workspaceId),
      matterScope,
    )).orderBy(asc(reviewTable.createdAt));
    return reply.send({ tables: rows, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = createReviewTableSchema.parse(request.body);
    if (body.matterId) {
      const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "read", resource: { type: "matter", id: body.matterId, workspaceId: session.workspaceId } });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }
    const [row] = await db.insert(reviewTable).values({ workspaceId: session.workspaceId, name: body.name, matterId: body.matterId, columns: body.columns ?? [], rows: body.rows ?? [], createdBy: session.userId }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.REVIEW_TABLE_CREATED, resourceType: "review_table", resourceId: row.id, traceId } });
    return reply.status(201).send({ table: row, trace_id: traceId });
  });

  fastify.post("/suggest-columns", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = z.object({ goal: z.string().trim().min(1).max(1000) }).parse(request.body ?? {});

    const suggestion = suggestReviewTableColumns(body.goal);

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "review_table.columns_suggested",
        resourceType: "workspace",
        resourceId: session.workspaceId,
        traceId,
        payload: { goal: body.goal, column_count: suggestion.columns.length },
      },
    });

    return reply.send({ ...suggestion, trace_id: traceId });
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
    const [latestExtraction] = await db.select({
      id: reviewTableExtraction.id,
      status: reviewTableExtraction.status,
      totalDocuments: reviewTableExtraction.totalDocuments,
      processedDocuments: reviewTableExtraction.processedDocuments,
      error: reviewTableExtraction.error,
      createdAt: reviewTableExtraction.createdAt,
    }).from(reviewTableExtraction).where(and(
      eq(reviewTableExtraction.tableId, id),
      eq(reviewTableExtraction.workspaceId, session.workspaceId),
    )).orderBy(desc(reviewTableExtraction.createdAt)).limit(1);
    return reply.send({ table: row, latestExtraction, trace_id: traceId });
  });

  fastify.patch<{ Params: { id: string }; Body: { name?: string; columns?: unknown[]; rows?: unknown[] } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const rawIfMatch = request.headers["if-match"];
    const ifMatch = Array.isArray(rawIfMatch) ? rawIfMatch[0] : rawIfMatch;
    const versionMatch = ifMatch?.match(/^(?:"(\d+)"|(\d+))$/);
    if (!versionMatch) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "If-Match table version required", 428, traceId);
    }
    const expectedVersion = Number(versionMatch[1] ?? versionMatch[2]);
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "If-Match table version is invalid", 400, traceId);
    }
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
    const body = updateReviewTableSchema.parse(request.body);
    if (Object.keys(body).length === 0) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "At least one table field must be updated", 400, traceId);
    }
    const [updated] = await db.transaction(async (tx) => {
      const [changed] = await tx.update(reviewTable).set({
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.columns !== undefined ? { columns: body.columns } : {}),
        ...(body.rows !== undefined ? { rows: body.rows } : {}),
        version: sql`${reviewTable.version} + 1`,
        updatedAt: new Date(),
      }).where(and(
        eq(reviewTable.id, id),
        eq(reviewTable.workspaceId, session.workspaceId),
        eq(reviewTable.version, expectedVersion),
      )).returning();
      if (!changed) {
        const [current] = await tx.select({ id: reviewTable.id }).from(reviewTable).where(and(
          eq(reviewTable.id, id),
          eq(reviewTable.workspaceId, session.workspaceId),
        ));
        if (!current) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
        throw new AppError(ErrorCode.CONFLICT, "Review table changed; reload before applying this update", 409, traceId);
      }

      const kind = body.name !== undefined
        ? "rename"
        : body.columns !== undefined
          ? "column_update"
          : "cell_update";
      await tx.insert(reviewTableChange).values({
        workspaceId: session.workspaceId,
        tableId: id,
        actorId: session.userId,
        kind,
        payload: { ...body, traceId, version: changed.version },
      });
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.REVIEW_TABLE_UPDATED,
          resourceType: "review_table",
          resourceId: id,
          traceId,
          payload: {
            previous_version: expectedVersion,
            version: changed.version,
            fields: Object.keys(body),
          },
        },
      });
      return [changed];
    });
    return reply.header("ETag", `"${updated.version}"`).send({ table: updated, trace_id: traceId });
  });

  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [table] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!table) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);

    if (table.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "manage",
        resource: { type: "matter", id: table.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    } else {
      const isCreator = table.createdBy === session.userId;
      const isAdmin = ["owner", "admin"].includes(session.role);
      if (!isCreator && !isAdmin) {
        throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
      }
    }

    await db.transaction(async (tx) => {
      await tx.delete(reviewTableChange).where(and(
        eq(reviewTableChange.tableId, id),
        eq(reviewTableChange.workspaceId, session.workspaceId),
      ));
      await tx.delete(reviewTableExtraction).where(and(
        eq(reviewTableExtraction.tableId, id),
        eq(reviewTableExtraction.workspaceId, session.workspaceId),
      ));
      await tx.delete(reviewTable).where(and(
        eq(reviewTable.id, id),
        eq(reviewTable.workspaceId, session.workspaceId),
      ));
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.REVIEW_TABLE_DELETED,
          resourceType: "review_table",
          resourceId: id,
          traceId,
          payload: {
            name: table.name,
            matterId: table.matterId,
          },
        },
      });
    });

    return reply.status(200).send({ success: true, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string } }>("/:id/changes", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [table] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!table) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    if (table.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: table.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    }
    const rows = await db.select().from(reviewTableChange)
      .where(and(
        eq(reviewTableChange.tableId, id),
        eq(reviewTableChange.workspaceId, session.workspaceId),
      ))
      .orderBy(asc(reviewTableChange.sequence));
    const cursor = rows.at(-1)?.sequence ?? 0;
    return reply.send({ changes: rows, cursor, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string }; Querystring: { after?: string } }>("/:id/stream", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [table] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!table) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);

    const principal = { id: session.userId, workspaceId: session.workspaceId };
    const canRead = async () => !table.matterId || can({
      db,
      logger,
      user: principal,
      action: "read",
      resource: { type: "matter", id: table.matterId, workspaceId: session.workspaceId },
    });
    if (!(await canRead())) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);

    const lastEventId = request.headers["last-event-id"];
    const rawCursor = (Array.isArray(lastEventId) ? lastEventId[0] : lastEventId) ?? request.query.after ?? "0";
    const cursorResult = z.coerce.number().int().nonnegative().safeParse(rawCursor);
    if (!cursorResult.success) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Invalid change cursor", 400, traceId);
    }
    let cursor = cursorResult.data;
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    reply.hijack();
    let connected = true;
    let lastHeartbeat = Date.now();
    const onClose = () => { connected = false; };
    reply.raw.on("close", onClose);
    const send = (event: string, data: unknown, sequence?: number) => {
      if (sequence !== undefined) reply.raw.write(`id: ${sequence}\n`);
      reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    const pause = () => new Promise((resolve) => setTimeout(resolve, 1000));

    try {
      send("ready", { cursor });
      while (connected && !reply.raw.destroyed) {
        if (!(await canRead())) {
          send("access_revoked", { message: "Table access is no longer available" });
          break;
        }
        const changes = await db.select().from(reviewTableChange).where(and(
          eq(reviewTableChange.tableId, id),
          eq(reviewTableChange.workspaceId, session.workspaceId),
          gt(reviewTableChange.sequence, cursor),
        )).orderBy(asc(reviewTableChange.sequence)).limit(100);
        for (const change of changes) {
          send("change", change, change.sequence);
          cursor = change.sequence;
        }
        if (changes.length === 0 && Date.now() - lastHeartbeat >= 15_000) {
          reply.raw.write(": heartbeat\n\n");
          lastHeartbeat = Date.now();
        }
        await pause();
      }
    } catch (error) {
      logger.error({ err: error, tableId: id, traceId }, "review table event stream failed");
      if (!reply.raw.destroyed) {
        send("error", { code: "stream_error", message: "Table updates are temporarily unavailable" });
      }
    } finally {
      reply.raw.off("close", onClose);
      if (!reply.raw.writableEnded) reply.raw.end();
    }
  });

  fastify.post<{ Params: { id: string }; Body: { format: "csv" | "json" } }>("/:id/exports", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = exportReviewTableSchema.parse(request.body);
    const [table] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!table) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    if (table.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: table.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    }
    const [record] = await db.insert(exportRecord).values({
      workspaceId: session.workspaceId,
      createdBy: session.userId,
      resourceType: "review_table",
      resourceId: id,
      format: body.format,
      status: "awaiting_approval",
      snapshot: {
        name: table.name,
        columns: table.columns,
        rows: table.rows,
      },
    }).returning();
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.EXPORT_INITIATED,
        resourceType: "export",
        resourceId: record.id,
        traceId,
        payload: { resource_type: "review_table", resource_id: id, format: body.format },
      },
    });
    return reply.status(202).send({
      export: {
        id: record.id,
        resourceType: record.resourceType,
        resourceId: record.resourceId,
        format: record.format,
        status: record.status,
        createdAt: record.createdAt,
      },
      trace_id: traceId,
    });
  });

  fastify.post<{ Params: { id: string } }>("/:id/extract", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [table] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!table) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    if (!table.matterId) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Review table must belong to a matter to extract documents", 400, traceId);
    }
    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "write",
      resource: { type: "matter", id: table.matterId, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);

    const columns = z.array(z.object({
      name: z.string().trim().min(1),
      type: z.string().optional(),
      required: z.boolean().optional(),
    }).passthrough()).min(1).parse(table.columns);
    if (new Set(columns.map((column) => column.name)).size !== columns.length) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Review table column names must be unique", 400, traceId);
    }
    if (!Array.isArray(table.rows)) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Select documents before starting extraction", 400, traceId);
    }
    const selectedIds = table.rows.map((row) => z.object({
      documentId: z.string().uuid(),
    }).passthrough().parse(row).documentId);
    const documentIds = [...new Set(selectedIds)];
    if (documentIds.length === 0) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Select documents before starting extraction", 400, traceId);
    }

    const permittedDocumentIds = await filter({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      resourceType: "document",
      resourceIds: documentIds,
      action: "read",
    });
    if (permittedDocumentIds.length !== documentIds.length) {
      throw new AppError(ErrorCode.NOT_FOUND, "Selected documents not found", 404, traceId);
    }
    const selectedDocuments = await db.select().from(document).where(and(
      eq(document.workspaceId, session.workspaceId),
      eq(document.matterId, table.matterId),
      isNull(document.deletedAt),
      inArray(document.id, permittedDocumentIds),
    ));
    if (selectedDocuments.length !== documentIds.length) {
      throw new AppError(ErrorCode.NOT_FOUND, "Selected documents not found", 404, traceId);
    }
    if (selectedDocuments.some((selected) => selected.status !== "ready")) {
      throw new AppError(ErrorCode.CONFLICT, "Selected documents must finish processing before extraction", 409, traceId);
    }

    const [extraction] = await db.transaction(async (tx) => {
      const [created] = await tx.insert(reviewTableExtraction).values({
        workspaceId: session.workspaceId,
        tableId: id,
        requestedBy: session.userId,
        traceId,
        documentIds,
        totalDocuments: documentIds.length,
      }).returning();
      await tx.insert(reviewTableChange).values({
        workspaceId: session.workspaceId,
        tableId: id,
        actorId: session.userId,
        kind: "extraction_queued",
        payload: { extractionId: created.id, traceId, documentCount: documentIds.length, columnCount: columns.length },
      });
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.REVIEW_TABLE_EXTRACTION_STARTED,
          resourceType: "review_table_extraction",
          resourceId: created.id,
          traceId,
          payload: { table_id: id, document_ids: documentIds, column_count: columns.length },
        },
      });
      return [created];
    });

    try {
      await getExtractionQueue().add("extract", { extractionId: extraction.id }, { jobId: extraction.id });
    } catch (error) {
      await db.transaction(async (tx) => {
        await tx.update(reviewTableExtraction).set({
          status: "failed",
          error: "queue_unavailable",
          finishedAt: new Date(),
          updatedAt: new Date(),
        }).where(eq(reviewTableExtraction.id, extraction.id));
        await tx.insert(reviewTableChange).values({
          workspaceId: session.workspaceId,
          tableId: id,
          actorId: session.userId,
          kind: "extraction_failed",
          payload: { extractionId: extraction.id, traceId, error: "queue_unavailable" },
        });
        await audit({
          db: tx,
          logger,
          event: {
            workspaceId: session.workspaceId,
            actorId: session.userId,
            action: AuditAction.REVIEW_TABLE_EXTRACTION_FAILED,
            resourceType: "review_table_extraction",
            resourceId: extraction.id,
            traceId,
            payload: { table_id: id, error: "queue_unavailable" },
          },
        });
      });
      logger.error({ err: error, extractionId: extraction.id, traceId }, "review table extraction enqueue failed");
      throw new AppError(ErrorCode.INTERNAL_ERROR, "Extraction could not be queued", 503, traceId);
    }

    return reply.status(202).send({
      extraction: {
        id: extraction.id,
        status: "queued",
        totalDocuments: documentIds.length,
        processedDocuments: 0,
      },
      trace_id: traceId,
    });
  });

  fastify.get<{ Params: { id: string; extractionId: string } }>("/:id/extractions/:extractionId", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const extractionId = z.string().uuid().parse(request.params.extractionId);
    const [table] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!table) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    if (table.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: table.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    }
    const [extraction] = await db.select({
      id: reviewTableExtraction.id,
      status: reviewTableExtraction.status,
      totalDocuments: reviewTableExtraction.totalDocuments,
      processedDocuments: reviewTableExtraction.processedDocuments,
      error: reviewTableExtraction.error,
      createdAt: reviewTableExtraction.createdAt,
      startedAt: reviewTableExtraction.startedAt,
      finishedAt: reviewTableExtraction.finishedAt,
    }).from(reviewTableExtraction).where(and(
      eq(reviewTableExtraction.id, extractionId),
      eq(reviewTableExtraction.tableId, id),
      eq(reviewTableExtraction.workspaceId, session.workspaceId),
    ));
    if (!extraction) throw new AppError(ErrorCode.NOT_FOUND, "Extraction not found", 404, traceId);
    return reply.send({ extraction, trace_id: traceId });
  });

  // PATCH /review-tables/:id/cells/bulk — verify, flag, lock/unlock many cells in one action
  fastify.patch<{ Params: { id: string } }>("/:id/cells/bulk", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = bulkReviewTableCellSchema.parse(request.body);

    const [table] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!table) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    if (table.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "write",
        resource: { type: "matter", id: table.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    } else if (table.createdBy !== session.userId && session.role !== "owner" && session.role !== "admin") {
      throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    }

    const rawRows = Array.isArray(table.rows) ? (table.rows as Array<Record<string, unknown>>) : [];
    // Collapse duplicate-document rows into one row per document + per-column
    // cells (the review-table model). Preserves applied model + per-row checks.
    const byDoc = new Map<string, Record<string, unknown>>();
    for (const row of rawRows) {
      const docId = typeof row["documentId"] === "string" ? row["documentId"] : "";
      byDoc.set(docId, { ...(byDoc.get(docId) ?? {}), ...row });
    }
    const existingRows = [...byDoc.values()];
    const rowByDoc = new Map(existingRows.map((r, i) => [String(r["documentId"] ?? ""), i]));
    const requestedKeys = new Set(body.cells.map((c) => `${c.documentId}::${c.column}`));
    if (requestedKeys.size !== body.cells.length) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Duplicate cells in bulk request", 400, traceId);
    }
    for (const cell of body.cells) {
      const rowIndex = rowByDoc.get(cell.documentId);
      if (rowIndex === undefined || !existingRows[rowIndex]?.[cell.column]) {
        throw new AppError(ErrorCode.NOT_FOUND, "One or more selected cells were not found", 404, traceId);
      }
    }

    const nextRows = existingRows.map((row) => ({ ...row }));
    const applied: Array<{ documentId: string; column: string }> = [];
    for (const cell of body.cells) {
      const rowIndex = rowByDoc.get(cell.documentId)!;
      const row = nextRows[rowIndex]!;
      const rawCell = row[cell.column];
      const currentCell: Record<string, unknown> =
        rawCell && typeof rawCell === "object" && !Array.isArray(rawCell)
          ? { ...(rawCell as Record<string, unknown>) }
          : { value: rawCell ?? null, status: "supported", citations: [], verificationStatus: "unverified", locked: false };

      const nextVerificationStatus = body.verificationStatus ?? (currentCell["verificationStatus"] as string | undefined) ?? "unverified";
      const nextLocked = body.locked ?? (currentCell["locked"] as boolean | undefined) ?? false;
      if (currentCell["locked"] === true && body.locked !== false && body.verificationStatus !== undefined) {
        continue; // locked cells are unchanged by a bulk verification action
      }
      row[cell.column] = {
        ...currentCell,
        verificationStatus: nextVerificationStatus,
        locked: nextLocked,
        ...(nextVerificationStatus === "verified"
          ? { verifiedBy: session.userId, verifiedAt: new Date().toISOString() }
          : {}),
      };
      applied.push({ documentId: cell.documentId, column: cell.column });
    }

    if (applied.length === 0) {
      return reply.send({ table, applied: 0, message: "No cells changed (selected cells may be locked)", trace_id: traceId });
    }

    const updated = await db.transaction(async (tx) => {
      const [changed] = await tx.update(reviewTable).set({
        rows: nextRows,
        version: sql`${reviewTable.version} + 1`,
        updatedAt: new Date(),
      }).where(and(eq(reviewTable.id, id), eq(reviewTable.workspaceId, session.workspaceId))).returning();
      await tx.insert(reviewTableChange).values({
        workspaceId: session.workspaceId,
        tableId: id,
        actorId: session.userId,
        kind: "cells_bulk_update",
        payload: { cells: applied, verificationStatus: body.verificationStatus ?? null, locked: body.locked ?? null, traceId, version: changed.version },
      });
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.REVIEW_TABLE_UPDATED,
          resourceType: "review_table",
          resourceId: id,
          traceId,
          payload: { kind: "cells_bulk_update", cell_count: applied.length, verification_status: body.verificationStatus ?? null, locked: body.locked ?? null, version: changed.version },
        },
      });
      return changed;
    });

    return reply.send({ table: updated, applied: applied.length, trace_id: traceId });
  });

  // PATCH /review-tables/:id/cells — verify, flag, lock/unlock, or override a single cell
  fastify.patch<{ Params: { id: string } }>("/:id/cells", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = verifyReviewTableCellSchema.parse(request.body);

    const [table] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!table) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);

    if (table.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "write",
        resource: { type: "matter", id: table.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    }

    const existingRows = Array.isArray(table.rows) ? (table.rows as Array<Record<string, unknown>>) : [];
    const rowIndex = existingRows.findIndex((r) => r["documentId"] === body.documentId);
    if (rowIndex === -1) {
      throw new AppError(ErrorCode.NOT_FOUND, "Document row not found in review table", 404, traceId);
    }

    const row = { ...existingRows[rowIndex]! };
    const rawCell = row[body.column];
    const currentCell: Record<string, unknown> =
      rawCell && typeof rawCell === "object" && !Array.isArray(rawCell)
        ? { ...(rawCell as Record<string, unknown>) }
        : { value: rawCell ?? null, status: "supported", citations: [] };

    if (currentCell["locked"] === true && body.locked !== false && body.value !== undefined) {
      throw new AppError(ErrorCode.CONFLICT, "Cell is locked; unlock before editing value", 409, traceId);
    }

    const nextVerificationStatus = body.verificationStatus ?? (currentCell["verificationStatus"] as string | undefined) ?? "unverified";
    const nextLocked = body.locked ?? (currentCell["locked"] as boolean | undefined) ?? false;
    const nextCell: Record<string, unknown> = {
      ...currentCell,
      ...(body.value !== undefined ? { value: body.value } : {}),
      verificationStatus: nextVerificationStatus,
      locked: nextLocked,
      ...(nextVerificationStatus === "verified"
        ? { verifiedBy: session.userId, verifiedAt: new Date().toISOString() }
        : {}),
    };

    row[body.column] = nextCell;
    const nextRows = [...existingRows];
    nextRows[rowIndex] = row;

    const updated = await db.transaction(async (tx) => {
      const [changed] = await tx.update(reviewTable).set({
        rows: nextRows,
        version: sql`${reviewTable.version} + 1`,
        updatedAt: new Date(),
      }).where(and(
        eq(reviewTable.id, id),
        eq(reviewTable.workspaceId, session.workspaceId),
      )).returning();

      await tx.insert(reviewTableChange).values({
        workspaceId: session.workspaceId,
        tableId: id,
        actorId: session.userId,
        kind: "cell_verify",
        payload: {
          documentId: body.documentId,
          column: body.column,
          verificationStatus: nextVerificationStatus,
          locked: nextLocked,
          traceId,
          version: changed.version,
        },
      });
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.REVIEW_TABLE_UPDATED,
          resourceType: "review_table",
          resourceId: id,
          traceId,
          payload: {
            kind: "cell_verify",
            document_id: body.documentId,
            column: body.column,
            verification_status: nextVerificationStatus,
            locked: nextLocked,
            version: changed.version,
          },
        },
      });
      return changed;
    });

    return reply.send({ table: updated, cell: nextCell, trace_id: traceId });
  });

  // POST /review-tables/:id/sync — incremental sync with newly added or updated matter documents
  fastify.post<{ Params: { id: string } }>("/:id/sync", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [table] = await db.select().from(reviewTable).where(and(
      eq(reviewTable.id, id),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    if (!table) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    if (!table.matterId) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Review table must belong to a matter to sync", 400, traceId);
    }

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "write",
      resource: { type: "matter", id: table.matterId, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);

    const columns = Array.isArray(table.columns) ? table.columns : [];
    if (columns.length === 0) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Review table must have at least one column before syncing", 400, traceId);
    }

    const matterDocs = await db.select({
      id: document.id,
      currentVersion: document.currentVersion,
      status: document.status,
    }).from(document).where(and(
      eq(document.workspaceId, session.workspaceId),
      eq(document.matterId, table.matterId),
      eq(document.status, "ready"),
      isNull(document.deletedAt),
    ));

    const permittedIds = matterDocs.length > 0
      ? await filter({
          db,
          logger,
          user: { id: session.userId, workspaceId: session.workspaceId },
          resourceType: "document",
          resourceIds: matterDocs.map((d) => d.id),
          action: "read",
        })
      : [];
    const permittedSet = new Set(permittedIds);

    const existingRows = Array.isArray(table.rows) ? (table.rows as Array<Record<string, unknown>>) : [];
    const extractedVersionByDoc = new Map<string, number>();
    for (const row of existingRows) {
      if (typeof row["documentId"] === "string") {
        const ver = typeof row["extractedVersion"] === "number" ? row["extractedVersion"] : 0;
        extractedVersionByDoc.set(row["documentId"], ver);
      }
    }

    const deltaDocumentIds = matterDocs
      .filter((d) => permittedSet.has(d.id))
      .filter((d) => !extractedVersionByDoc.has(d.id) || d.currentVersion > (extractedVersionByDoc.get(d.id) ?? 0))
      .map((d) => d.id);

    if (deltaDocumentIds.length === 0) {
      return reply.send({ synced: false, queued: 0, message: "Table is up to date", trace_id: traceId });
    }

    const extraction = await db.transaction(async (tx) => {
      const [created] = await tx.insert(reviewTableExtraction).values({
        workspaceId: session.workspaceId,
        tableId: id,
        requestedBy: session.userId,
        traceId,
        documentIds: deltaDocumentIds,
        totalDocuments: deltaDocumentIds.length,
      }).returning();
      await tx.insert(reviewTableChange).values({
        workspaceId: session.workspaceId,
        tableId: id,
        actorId: session.userId,
        kind: "extraction_queued",
        payload: { extractionId: created.id, traceId, incremental: true, documentCount: deltaDocumentIds.length, columnCount: columns.length },
      });
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.REVIEW_TABLE_EXTRACTION_STARTED,
          resourceType: "review_table_extraction",
          resourceId: created.id,
          traceId,
          payload: { table_id: id, incremental: true, document_ids: deltaDocumentIds, column_count: columns.length },
        },
      });
      return created;
    });

    await getExtractionQueue().add("extract", { extractionId: extraction.id }, { jobId: extraction.id });

    return reply.status(202).send({
      synced: true,
      queued: deltaDocumentIds.length,
      extraction: {
        id: extraction.id,
        status: "queued",
        totalDocuments: deltaDocumentIds.length,
        processedDocuments: 0,
      },
      trace_id: traceId,
    });
  });
};