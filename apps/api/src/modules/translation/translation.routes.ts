import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import {
  document, documentVersion, translation,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit } from "@harvey/audit";
import { can } from "@harvey/permissions";
import { translateText } from "@harvey/models";
import { createStorage } from "@harvey/storage";
import crypto from "node:crypto";
import path from "node:path";
import { translateTextSchema, translateDocumentSchema } from "./translation.schemas";

export interface TranslationRoutesOptions { db: DbClient; }

const storage = createStorage();

export const translationRoutes: FastifyPluginAsync<TranslationRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // POST /translation/text — translate pasted text from any thread
  fastify.post("/text", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = translateTextSchema.parse(request.body);
    let result;
    try {
      result = await translateText(body.text, body.target_language, body.source_language);
    } catch (err) {
      throw new AppError(ErrorCode.INTERNAL_ERROR, err instanceof Error ? err.message : "Translation failed", 502, traceId);
    }
    const [row] = await db.insert(translation).values({
      workspaceId: session.workspaceId,
      sourceText: body.text,
      translatedText: result.text,
      sourceLanguage: result.detectedSourceLanguage,
      targetLanguage: body.target_language,
      provider: result.provider,
      createdBy: session.userId,
    }).returning();
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "translation.text_created",
        resourceType: "translation",
        resourceId: row.id,
        traceId,
        payload: { target_language: body.target_language, source_language: result.detectedSourceLanguage, provider: result.provider },
      },
    });
    return reply.status(201).send({
      translation: row,
      translated_text: result.text,
      detected_source_language: result.detectedSourceLanguage,
      provider: result.provider,
      trace_id: traceId,
    });
  });

  // POST /translation/document — translate an uploaded document into a new Vault document
  fastify.post("/document", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = translateDocumentSchema.parse(request.body);

    const [source] = await db.select().from(document).where(and(
      eq(document.id, body.document_id),
      eq(document.workspaceId, session.workspaceId),
    ));
    if (!source) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "document", id: source.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);

    // Use the latest version's extracted text as the translation source.
    const [version] = await db.select().from(documentVersion)
      .where(eq(documentVersion.documentId, source.id))
      .orderBy(desc(documentVersion.version))
      .limit(1);
    const sourceText = version?.extractedText;
    if (!sourceText?.trim()) {
      throw new AppError(ErrorCode.CONFLICT, "The document has no extracted text to translate", 409, traceId);
    }

    let result;
    try {
      result = await translateText(sourceText, body.target_language, body.source_language);
    } catch (err) {
      throw new AppError(ErrorCode.INTERNAL_ERROR, err instanceof Error ? err.message : "Translation failed", 502, traceId);
    }

    // Write the translated file via @harvey/storage and register it as a new document.
    const newId = crypto.randomUUID();
    const name = `${source.name.replace(/(\.[^.]+)?$/, "")} (${body.target_language.toUpperCase()}).txt`;
    const storageKey = path.join(newId, "v1", `${newId}.txt`);
    await storage.put(storageKey, Buffer.from(result.text, "utf8"), "text/plain");

    const [translatedDoc] = await db.insert(document).values({
      id: newId,
      workspaceId: session.workspaceId,
      matterId: source.matterId,
      name,
      mime: "text/plain",
      documentType: "translation",
      size: Buffer.byteLength(result.text, "utf8"),
      hash: crypto.createHash("sha256").update(result.text).digest("hex"),
      currentVersion: 1,
      status: "ready",
    }).returning();
    const wordCount = result.text.trim().split(/\s+/).length;
    await db.insert(documentVersion).values({
      documentId: newId,
      version: 1,
      storageKey,
      extractedText: result.text,
      pageCount: Math.max(1, Math.ceil(wordCount / 350)),
      createdBy: session.userId,
    });
    const [row] = await db.insert(translation).values({
      workspaceId: session.workspaceId,
      sourceDocumentId: source.id,
      translatedDocumentId: newId,
      sourceLanguage: result.detectedSourceLanguage,
      targetLanguage: body.target_language,
      provider: result.provider,
      createdBy: session.userId,
    }).returning();
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "translation.document_created",
        resourceType: "translation",
        resourceId: row.id,
        traceId,
        payload: { source_document_id: source.id, translated_document_id: newId, target_language: body.target_language, provider: result.provider },
      },
    });
    return reply.status(201).send({
      translation: row,
      document: translatedDoc,
      provider: result.provider,
      trace_id: traceId,
    });
  });

  // GET /translation — list translations in the workspace
  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(translation)
      .where(eq(translation.workspaceId, session.workspaceId))
      .orderBy(desc(translation.createdAt));
    return reply.send({ translations: rows, trace_id: traceId });
  });

  // GET /translation/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [row] = await db.select().from(translation).where(and(
      eq(translation.id, id),
      eq(translation.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Translation not found", 404, traceId);
    return reply.send({ translation: row, trace_id: traceId });
  });
};
