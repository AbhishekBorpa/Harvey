import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { document, documentVersion } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { can, filter } from "@harvey/permissions";
import { audit, AuditAction } from "@harvey/audit";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Queue } from "bullmq";
import IORedis from "ioredis";

const UPLOAD_DIR = process.env["UPLOAD_DIR"] ?? "./uploads";
const redis = new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
const ingestQueue = new Queue("ingest-document", { connection: redis });

function ensureDir(p: string) {
  fs.mkdirSync(p, { recursive: true });
}

export interface DocumentsRoutesOptions {
  db: DbClient;
}

export const documentsRoutes: FastifyPluginAsync<DocumentsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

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
    if (!matterId) {
      // list across permitted matters
      const permitted = await filter({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, resourceType: "matter", resourceIds: [], action: "read" });
      const rows = permitted.length
        ? await db.select().from(document).where(and(eq(document.workspaceId, session.workspaceId), isNull(document.deletedAt), inArray(document.matterId, permitted)))
        : [];
      return reply.send({ documents: rows, trace_id: traceId });
    }
    const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "read", resource: { type: "matter", id: matterId, workspaceId: session.workspaceId } });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    const rows = await db.select().from(document).where(and(eq(document.matterId, matterId), isNull(document.deletedAt)));
    return reply.send({ documents: rows, trace_id: traceId });
  });

  // POST /documents (JSON upload)
  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = z.object({
      matter_id: z.string().uuid(),
      name: z.string().min(1).max(255),
      mime: z.string().min(1),
      content_base64: z.string().min(1),
    }).parse(request.body);

    const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "write", resource: { type: "matter", id: body.matter_id, workspaceId: session.workspaceId } });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);

    const buf = Buffer.from(body.content_base64, "base64");
    const hash = crypto.createHash("sha256").update(buf).digest("hex");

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

    const dir = path.join(UPLOAD_DIR, doc.id, "v1");
    ensureDir(dir);
    const storageKey = path.join(dir, body.name);
    fs.writeFileSync(storageKey, buf);

    // Extract text
    let extractedText = "";
    let pageCount = 1;
    if (body.mime.startsWith("text/") || body.mime === "application/json") {
      extractedText = buf.toString("utf8");
    } else if (body.mime === "application/pdf") {
      try {
        const { PDFParse } = await import("pdf-parse");
        const parser = new PDFParse({ data: buf });
        const result = await parser.getText();
        const pages = result.pages ?? [];
        extractedText = pages
          .map((page) => `-- Page ${page.num} --\n${page.text}`)
          .join("\n\n");
        pageCount = result.total || pages.length || 1;
        await parser.destroy();
      } catch (e) {
        extractedText = `[pdf extraction failed: ${(e as Error).message}]`;
      }
    } else {
      extractedText = `[binary document: ${body.name}]`;
    }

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

  // POST /documents/:id/versions — persist a new draft/work-product version
  fastify.post<{ Params: { id: string } }>("/:id/versions", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = z.object({
      content_text: z.string().min(1).max(5_000_000),
      name: z.string().min(1).max(255).optional(),
    }).parse(request.body);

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
      resource: { type: "matter", id: doc.matterId, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);

    const nextVersion = doc.currentVersion + 1;
    const dir = path.join(UPLOAD_DIR, doc.id, `v${nextVersion}`);
    ensureDir(dir);
    const storageName = body.name ?? doc.name;
    const storageKey = path.join(dir, storageName);
    fs.writeFileSync(storageKey, body.content_text, "utf8");

    const [version] = await db.insert(documentVersion).values({
      documentId: doc.id,
      version: nextVersion,
      storageKey,
      extractedText: body.content_text,
      pageCount: Math.max(1, Math.ceil(body.content_text.length / 4000)),
      createdBy: session.userId,
    }).returning();
    await db.update(document).set({
      name: storageName,
      currentVersion: nextVersion,
      status: "ready",
      size: Buffer.byteLength(body.content_text, "utf8"),
      updatedAt: new Date(),
    }).where(eq(document.id, doc.id));
    await audit({
      db,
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
    return reply.status(201).send({ document: doc, version, trace_id: traceId });
  });

  // GET /documents/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [doc] = await db.select().from(document).where(and(eq(document.id, id), eq(document.workspaceId, session.workspaceId), isNull(document.deletedAt)));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "read", resource: { type: "matter", id: doc.matterId, workspaceId: session.workspaceId } });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    return reply.send({ document: doc, trace_id: traceId });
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
      resource: { type: "matter", id: doc.matterId, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    const versions = await db.select().from(documentVersion).where(eq(documentVersion.documentId, id));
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
      resource: { type: "matter", id: doc.matterId, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    await db.update(document).set({ deletedAt: new Date(), status: "deleted", updatedAt: new Date() }).where(eq(document.id, id));
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.DOCUMENT_DELETED, resourceType: "document", resourceId: id, traceId } });
    return reply.send({ ok: true, trace_id: traceId });
  });
};