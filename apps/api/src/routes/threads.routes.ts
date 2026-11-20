import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, desc, eq } from "drizzle-orm";
import { thread, message } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { can } from "@harvey/permissions";
import { audit, AuditAction } from "@harvey/audit";
import { getProvider } from "@harvey/models";
import { search } from "@harvey/retrieval";

export interface ThreadsRoutesOptions {
  db: DbClient;
}

export const threadsRoutes: FastifyPluginAsync<ThreadsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /threads
  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(thread).where(and(
      eq(thread.workspaceId, session.workspaceId),
      eq(thread.userId, session.userId),
    )).orderBy(asc(thread.createdAt));
    return reply.send({ threads: rows, trace_id: traceId });
  });

  // POST /threads
  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = z.object({ title: z.string().min(1).max(200), matter_id: z.string().uuid().optional() }).parse(request.body);
    if (body.matter_id) {
      const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "read", resource: { type: "matter", id: body.matter_id, workspaceId: session.workspaceId } });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }
    const [row] = await db.insert(thread).values({
      workspaceId: session.workspaceId,
      userId: session.userId,
      matterId: body.matter_id,
      title: body.title,
    }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.THREAD_CREATED, resourceType: "thread", resourceId: row.id, traceId } });
    return reply.status(201).send({ thread: row, trace_id: traceId });
  });

  // GET /threads/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [row] = await db.select().from(thread).where(and(
      eq(thread.id, id),
      eq(thread.workspaceId, session.workspaceId),
      eq(thread.userId, session.userId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Thread not found", 404, traceId);
    if (row.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: row.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Thread not found", 404, traceId);
    }
    const msgs = await db.select().from(message).where(eq(message.threadId, id)).orderBy(asc(message.createdAt));
    return reply.send({ thread: row, messages: msgs, trace_id: traceId });
  });

  // POST /threads/:id/messages  -> { messageId }
  fastify.post<{ Params: { id: string } }>("/:id/messages", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [t] = await db.select().from(thread).where(and(
      eq(thread.id, id),
      eq(thread.workspaceId, session.workspaceId),
      eq(thread.userId, session.userId),
    ));
    if (!t) throw new AppError(ErrorCode.NOT_FOUND, "Thread not found", 404, traceId);
    if (t.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: t.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Thread not found", 404, traceId);
    }
    const body = z.object({ content: z.string().min(1) }).parse(request.body);
    const [msg] = await db.insert(message).values({
      threadId: id,
      role: "user",
      content: body.content,
      model: "user",
    }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.MESSAGE_CREATED, resourceType: "message", resourceId: msg.id, traceId } });
    return reply.status(201).send({ messageId: msg.id, trace_id: traceId });
  });

  // GET /threads/:id/stream  (SSE) — stub model gateway
  fastify.get<{ Params: { id: string } }>("/:id/stream", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [t] = await db.select().from(thread).where(and(
      eq(thread.id, id),
      eq(thread.workspaceId, session.workspaceId),
      eq(thread.userId, session.userId),
    ));
    if (!t) {
      reply.code(404).send({ error: { code: "not_found", message: "Thread not found", trace_id: traceId } });
      return;
    }
    if (t.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: t.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) {
        reply.code(404).send({ error: { code: "not_found", message: "Thread not found", trace_id: traceId } });
        return;
      }
    }

    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    const send = (event: string, data: unknown) => {
      reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const userMsg = await db.select().from(message).where(eq(message.threadId, id)).orderBy(desc(message.createdAt)).limit(1);
    const question = userMsg[0]?.content ?? "";

    if (!question) {
      send("error", { code: "no_question", message: "No user question is available", trace_id: traceId });
      reply.raw.end();
      return;
    }

    // Permissions resolve inside retrieval; never load every chunk for a matter.
    const retrieved = await search({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      matterId: t.matterId ?? undefined,
      query: question,
      limit: 8,
    });
    const chunks = retrieved.map((row) => ({
      id: row.chunkId,
      text: row.text,
      documentId: row.documentId,
      documentName: row.documentName,
      page: row.page,
    }));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.RETRIEVAL_QUERY,
        resourceType: "thread",
        resourceId: id,
        traceId,
        payload: { matter_id: t.matterId, retrieved_documents: [...new Set(chunks.map((chunk) => chunk.documentId))], chunk_count: chunks.length },
      },
    });

    if (chunks.length === 0) {
      const answer = "I could not find any information in the documents available to you.";
      await db.insert(message).values({
        threadId: id,
        role: "assistant",
        content: answer,
        citations: null,
        model: "none",
        tokensIn: 0,
        tokensOut: 0,
      });
      send("done", { trace_id: traceId, citations: [], answer });
      reply.raw.end();
      return;
    }

    const provider = getProvider();
    const context = chunks.map((c, i) => `[${i + 1}] ${c.text}`).join("\n");

    const messages = [
      { role: "system" as const, content: "You are a legal AI assistant. Answer only from the provided document context. Every factual statement must carry an inline citation like [1]. If the context does not support a statement, say that it is not established. Do not use prior knowledge." },
      { role: "user" as const, content: `Context:\n${context}\n\nQuestion: ${question}` },
    ];

    let answer = "";
    try {
      const result = await provider.stream!({ model: "stub", messages }, (tok) => {
        answer += tok;
        send("token", { text: tok });
      });

      const citations = chunks.map((chunk, index) => ({
        index: index + 1,
        document_id: chunk.documentId,
        document_name: chunk.documentName,
        page: chunk.page,
        snippet: chunk.text.slice(0, 120),
      }));

      const citedIndexes = new Set([...answer.matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1])));
      const validIndexes = new Set(citations.map((citation) => citation.index));
      const hasUnsupportedCitation = [...citedIndexes].some((index) => !validIndexes.has(index));
      if (hasUnsupportedCitation) {
        send("error", {
          code: "unsupported_citation",
          message: "The model returned a citation not supported by retrieved sources",
          trace_id: traceId,
        });
        reply.raw.end();
        return;
      }
      if (citedIndexes.size === 0) {
        send("error", {
          code: "uncited_answer",
          message: "The model returned an answer without source citations",
          trace_id: traceId,
        });
        reply.raw.end();
        return;
      }

      for (const citation of citations) {
        send("citation", citation);
      }

      await db.insert(message).values({
        threadId: id,
        role: "assistant",
        content: answer,
        citations: citations.length ? citations : null,
        model: result.model,
        tokensIn: result.tokensIn,
        tokensOut: result.tokensOut,
      });

      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.MODEL_STREAM,
          resourceType: "thread",
          resourceId: id,
          traceId,
          payload: { model: result.model, tokens_in: result.tokensIn, tokens_out: result.tokensOut, chunks: chunks.length },
        },
      });

      send("done", { trace_id: traceId, citations });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Model request failed";
      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.MODEL_STREAM,
          resourceType: "thread",
          resourceId: id,
          traceId,
          payload: { status: "failed", error: message },
        },
      }).catch((auditError) => logger.error({ auditError, traceId }, "model failure audit failed"));
      send("error", { code: "model_error", message: "Model request failed", trace_id: traceId });
    }
    reply.raw.end();
  });
};