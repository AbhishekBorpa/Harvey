import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { document, documentVersion, exportRecord, workspaceConfig, clientMatter } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { can, filter } from "@harvey/permissions";
import { resolveEffectiveRetention } from "../retention/effective-policy";
import {
  uploadDocumentSchema,
  updateDocumentContentSchema,
  exportDocumentSchema,
} from "./documents.schemas";
import { audit, AuditAction } from "@harvey/audit";
import path from "node:path";
import crypto from "node:crypto";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { createStorage } from "@harvey/storage";
import { autoSyncReviewTablesForMatter } from "../review-tables/auto-sync";
import { extractDocumentText } from "./extract";
import { findDuplicateDocument } from "./dedup";
import { MalwareDetectedError, scanForMalware } from "./scan";

const storage = createStorage();

export interface DocumentsRoutesOptions {
  db: DbClient;
}

export const documentsRoutes: FastifyPluginAsync<DocumentsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  const redis = new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
  const ingestQueue = new Queue("ingest-document", { connection: redis });

  async function guardMalware(
    buf: Buffer,
    name: string,
    workspaceId: string,
    actorId: string,
    traceId: string,
  ) {
    try {
      await scanForMalware(buf, name);
    } catch (error) {
      if (error instanceof MalwareDetectedError) {
        await audit({
          db,
          logger,
          event: {
            workspaceId,
            actorId,
            action: AuditAction.DOCUMENT_MALWARE_DETECTED,
            resourceType: "document_upload",
            resourceId: name,
            traceId,
            payload: { name, size: buf.length, signature: error.signature },
          },
        });
        throw new AppError(ErrorCode.VALIDATION_ERROR, `Malware detected: ${error.signature}`, 422, traceId);
      }
      throw new AppError(
        ErrorCode.INTERNAL_ERROR,
        `Malware scan unavailable: ${(error as Error).message.slice(0, 200)}`,
        500,
        traceId,
      );
    }
  }

  fastify.addHook("onClose", async () => {
    await ingestQueue.close();
    await redis.quit();
  });

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /documents?matter_id=...
  fastify.get<{ Querystring: { matter_id?: string } }>("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const matterId = request.query.matter_id;
    const permitted = await filter({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      resourceType: "document",
      resourceIds: [],
      action: "read",
    });
    const rows = permitted.length
      ? await db.select().from(document).where(and(
          eq(document.workspaceId, session.workspaceId),
          isNull(document.deletedAt),
          inArray(document.id, permitted),
          ...(matterId ? [eq(document.matterId, matterId)] : []),
        ))
      : [];
    return reply.send({ documents: rows, trace_id: traceId });
  });

  // POST /documents (JSON upload)
  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = uploadDocumentSchema.parse(request.body);

    const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "write", resource: { type: "matter", id: body.matter_id, workspaceId: session.workspaceId } });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);

    const buf = Buffer.from(body.content_base64, "base64");
    const hash = crypto.createHash("sha256").update(buf).digest("hex");

    await guardMalware(buf, body.name, session.workspaceId, session.userId, traceId);

    const duplicate = await findDuplicateDocument(db, session.workspaceId, body.matter_id, hash);
    if (duplicate) {
      await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.DOCUMENT_DUPLICATE_DETECTED, resourceType: "document", resourceId: duplicate.id, traceId, payload: { name: body.name, size: buf.length } } });
      return reply.status(200).send({ document: duplicate, duplicate: true, status: duplicate.status, trace_id: traceId });
    }

    const [doc] = await db.insert(document).values({
      workspaceId: session.workspaceId,
      matterId: body.matter_id,
      name: body.name,
      mime: body.mime,
      size: buf.length,
      hash,
      currentVersion: 1,
      status: "processing",
    }).returning();

      const storageKey = path.join(doc.id, "v1", body.name);
      await storage.put(storageKey, buf, body.mime);

    const { extractedText, pageCount } = await extractDocumentText(buf, body.mime, body.name);

    const [ver] = await db.insert(documentVersion).values({
      documentId: doc.id,
      version: 1,
      storageKey,
      extractedText,
      pageCount,
      createdBy: session.userId as any,
    }).returning();

    await ingestQueue.add("ingest", { documentId: doc.id, version: 1 }, { jobId: doc.id });

    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.DOCUMENT_UPLOADED, resourceType: "document", resourceId: doc.id, traceId, payload: { name: body.name, size: buf.length } } });

    return reply.status(201).send({ document: doc, version: ver, status: "processing", trace_id: traceId });
  });

  // POST /documents/upload — multipart file upload
  fastify.post<{ Querystring: { matter_id?: string } }>(
    "/upload",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const session = requireSession(request);

      const matterId = request.query.matter_id ?? "";
      if (!matterId) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, "matter_id is required", 400, traceId);
      }

      const filePart: any = await request.file();
      if (!filePart) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, "No file part in multipart request", 400, traceId);
      }

      const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "write", resource: { type: "matter", id: matterId, workspaceId: session.workspaceId } });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);

      // Collect file bytes
      const fileBuf = await filePart.toBuffer();
      const buf = fileBuf;
      const hash = crypto.createHash("sha256").update(buf).digest("hex");
      const mime = filePart.mimetype ?? "application/octet-stream";
      const name = filePart.filename ?? "unnamed";

      await guardMalware(buf, name, session.workspaceId, session.userId, traceId);

      const duplicate = await findDuplicateDocument(db, session.workspaceId, matterId, hash);
      if (duplicate) {
        await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.DOCUMENT_DUPLICATE_DETECTED, resourceType: "document", resourceId: duplicate.id, traceId, payload: { name, size: buf.length } } });
        return reply.status(200).send({ document: duplicate, duplicate: true, status: duplicate.status, trace_id: traceId });
      }

      const [doc] = await db.insert(document).values({
        workspaceId: session.workspaceId,
        matterId,
        name,
        mime,
        size: buf.length,
        hash,
        currentVersion: 1,
        status: "processing",
      }).returning();

      const storageKey = path.join(doc.id, "v1", name);
      await storage.put(storageKey, buf, mime);

      const { extractedText, pageCount } = await extractDocumentText(buf, mime, name);

      const [ver] = await db.insert(documentVersion).values({
        documentId: doc.id,
        version: 1,
        storageKey,
        extractedText,
        pageCount,
        createdBy: session.userId as any,
      }).returning();

      await ingestQueue.add("ingest", { documentId: doc.id, version: 1 }, { jobId: doc.id });

      if (doc.matterId) {
        await autoSyncReviewTablesForMatter({
          db,
          logger,
          workspaceId: session.workspaceId,
          matterId: doc.matterId,
          actorId: session.userId,
          doc: { id: doc.id, name: doc.name },
          traceId,
        });
      }

      await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.DOCUMENT_UPLOADED, resourceType: "document", resourceId: doc.id, traceId, payload: { name, size: buf.length, mime } } });

      return reply.status(201).send({ document: doc, version: ver, status: "processing", trace_id: traceId });
    },
  );

  // POST /documents/:id/versions — persist a new draft/work-product version
  fastify.post<{ Params: { id: string } }>("/:id/versions", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const rawIfMatch = request.headers["if-match"];
    const ifMatch = Array.isArray(rawIfMatch) ? rawIfMatch[0] : rawIfMatch;
    const versionMatch = ifMatch?.match(/^(?:"(\d+)"|(\d+))$/);
    if (!versionMatch) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "If-Match document version required", 428, traceId);
    }
    const expectedVersion = Number(versionMatch[1] ?? versionMatch[2]);
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "If-Match document version is invalid", 400, traceId);
    }
    const body = updateDocumentContentSchema.parse(request.body);

    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "write",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);

    const storageName = body.name ?? doc.name;
    const bodyHash = crypto.createHash("sha256").update(body.content_text, "utf8").digest("hex");
    const result = await db.transaction(async (tx) => {
      const now = new Date();
      const [updatedDocument] = await tx.update(document).set({
        name: storageName,
        currentVersion: sql`${document.currentVersion} + 1`,
        status: "ready",
        size: Buffer.byteLength(body.content_text, "utf8"),
        hash: bodyHash,
        updatedAt: now,
      }).where(and(
        eq(document.id, doc.id),
        eq(document.workspaceId, session.workspaceId),
        eq(document.currentVersion, expectedVersion),
        isNull(document.deletedAt),
      )).returning();
      if (!updatedDocument) {
        const [current] = await tx.select({ id: document.id }).from(document).where(and(
          eq(document.id, doc.id),
          eq(document.workspaceId, session.workspaceId),
          isNull(document.deletedAt),
        ));
        if (!current) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
        throw new AppError(ErrorCode.CONFLICT, "Document changed; reload before saving this version", 409, traceId);
      }

      const nextVersion = updatedDocument.currentVersion;
      const storageKey = path.join(doc.id, `v${nextVersion}`, `${doc.id}.txt`);
      await storage.put(storageKey, Buffer.from(body.content_text, "utf8"), "text/plain");
      const [version] = await tx.insert(documentVersion).values({
        documentId: doc.id,
        version: nextVersion,
        storageKey,
        extractedText: body.content_text,
        pageCount: Math.max(1, Math.ceil(body.content_text.length / 4000)),
        createdBy: session.userId,
        createdAt: now,
      }).returning();
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.DOCUMENT_VERSION_CREATED,
          resourceType: "document",
          resourceId: doc.id,
          traceId,
          payload: { version: nextVersion, name: storageName },
        },
      });
      return { document: updatedDocument, version };
    });
    return reply.status(201).send({
      document: {
        id: result.document.id,
        name: result.document.name,
        matterId: result.document.matterId,
        currentVersion: result.document.currentVersion,
        status: result.document.status,
        updatedAt: result.document.updatedAt,
      },
      version: {
        id: result.version.id,
        version: result.version.version,
        pageCount: result.version.pageCount,
        createdAt: result.version.createdAt,
      },
      trace_id: traceId,
    });
  });

  fastify.post<{ Params: { id: string }; Body: { format: "csv" | "json" | "txt" } }>("/:id/exports", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = exportDocumentSchema.parse(request.body);
    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    const [version] = await db.select().from(documentVersion).where(and(
      eq(documentVersion.documentId, doc.id),
      eq(documentVersion.version, doc.currentVersion),
    ));
    if (!version) throw new AppError(ErrorCode.NOT_FOUND, "Document version not found", 404, traceId);
    const [record] = await db.insert(exportRecord).values({
      workspaceId: session.workspaceId,
      createdBy: session.userId,
      resourceType: "document",
      resourceId: doc.id,
      format: body.format,
      status: "awaiting_approval",
      snapshot: {
        name: doc.name,
        mime: doc.mime,
        version: version.version,
        pageCount: version.pageCount,
        extractedText: version.extractedText ?? "",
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
        payload: { resource_type: "document", resource_id: doc.id, format: body.format },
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

  // GET /documents/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [doc] = await db.select().from(document).where(and(eq(document.id, id), eq(document.workspaceId, session.workspaceId), isNull(document.deletedAt)));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "read", resource: { type: "document", id: doc.id, workspaceId: session.workspaceId } });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    if (doc.documentType === "draft") {
      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.DRAFT_VIEWED,
          resourceType: "draft",
          resourceId: doc.id,
          traceId,
        },
      });
    }
    let clientMatterDetails: { id: string; client: string; name: string; number: string | null } | null = null;
    if (doc.clientMatterId) {
      const [cm] = await db.select().from(clientMatter).where(eq(clientMatter.id, doc.clientMatterId));
      if (cm) clientMatterDetails = { id: cm.id, client: cm.client, name: cm.name, number: cm.number };
    }
    return reply.send({ document: doc, client_matter: clientMatterDetails, trace_id: traceId });
  });

  // GET /documents/:id/versions
  fastify.get<{ Params: { id: string } }>("/:id/versions", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    const versions = await db.select({
      id: documentVersion.id,
      documentId: documentVersion.documentId,
      version: documentVersion.version,
      extractedText: documentVersion.extractedText,
      pageCount: documentVersion.pageCount,
      createdBy: documentVersion.createdBy,
      createdAt: documentVersion.createdAt,
    }).from(documentVersion)
      .where(eq(documentVersion.documentId, id))
      .orderBy(asc(documentVersion.version));
    if (doc.documentType === "draft") {
      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.DRAFT_VERSIONS_VIEWED,
          resourceType: "draft",
          resourceId: doc.id,
          traceId,
          payload: { count: versions.length },
        },
      });
    }
    return reply.send({ versions, trace_id: traceId });
  });

  // DELETE /documents/:id
  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "manage",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);

    const effective = await resolveEffectiveRetention(db, session.workspaceId, doc.matterId, doc.clientMatterId);
    // Legacy workspace config can still enforce a litigation hold as a safety net.
    const [cfg] = await db
      .select({ dataRetention: workspaceConfig.dataRetention })
      .from(workspaceConfig)
      .where(eq(workspaceConfig.workspaceId, session.workspaceId))
      .limit(1);
    const legacy = (cfg?.dataRetention ?? {}) as Record<string, string | undefined>;
    if (effective.litigationHold || legacy["litigation_hold"] === "true") {
      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "document.delete_blocked",
          resourceType: "document",
          resourceId: id,
          traceId,
          payload: { reason: "litigation_hold", source: effective.source },
        },
      });
      throw new AppError(
        ErrorCode.CONFLICT,
        `Document cannot be deleted while a litigation hold is active (${effective.source} policy)`,
        409,
        traceId,
      );
    }

    const minDays = effective.retentionDays;
    if (Number.isFinite(minDays) && minDays > 0) {
      const ageDays = (Date.now() - doc.createdAt.getTime()) / (1000 * 60 * 60 * 24);
      if (ageDays < minDays) {
        await audit({
          db,
          logger,
          event: {
            workspaceId: session.workspaceId,
            actorId: session.userId,
            action: "document.delete_blocked",
            resourceType: "document",
            resourceId: id,
            traceId,
            payload: { reason: "retention_window", retention_days: minDays, source: effective.source },
          },
        });
        throw new AppError(
          ErrorCode.CONFLICT,
          `Document is within the ${minDays}-day mandatory retention window (${effective.source} policy)`,
          409,
          traceId,
        );
      }
    }

    await db.update(document).set({ deletedAt: new Date(), status: "deleted", updatedAt: new Date() }).where(eq(document.id, id));
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.DOCUMENT_DELETED, resourceType: "document", resourceId: id, traceId } });
    return reply.send({ ok: true, trace_id: traceId });
  });
};