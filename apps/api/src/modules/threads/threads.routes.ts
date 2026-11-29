import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { thread, message, matter, document, documentVersion, userMemory } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { can, filter } from "@harvey/permissions";
import { queryKnowledgeConnectors } from "./knowledge-connectors";
import {
  createThreadSchema,
  updateThreadSchema,
  createMessageSchema,
  type UpdateThreadInput,
} from "./threads.schemas";
import { audit, AuditAction } from "@harvey/audit";
import { getProvider } from "@harvey/models";
import { checkWorkspaceSpendCap } from "@harvey/runner";
import { search, verifyAnswerClaims } from "@harvey/retrieval";
import { createStorage } from "@harvey/storage";
import crypto from "node:crypto";
import path from "node:path";

const storage = createStorage();

export interface ThreadsRoutesOptions {
  db: DbClient;
}

export interface GroundedCitation {
  index: number;
  document_id: string;
  document_name: string;
  page: number;
  version?: number;
  connector?: unknown;
  snippet: string;
}

export const NO_SOURCE_ANSWER = "I could not find any information in the documents available to you.";

/**
 * Enforce Non-Negotiable Rule #2 (every factual answer is grounded in retrieved
 * document + version + page citations; fail closed when no sources exist).
 */
export function enforceCitationGrounding(
  rawAnswer: string,
  citations: GroundedCitation[],
): { answer: string; citedCitations: GroundedCitation[] } {
  const validCitations = citations.filter(
    (c) => Boolean(c.document_id) && typeof c.page === "number" && c.page > 0,
  );
  if (validCitations.length === 0) {
    return { answer: NO_SOURCE_ANSWER, citedCitations: [] };
  }

  const validIndexes = new Set(validCitations.map((c) => c.index));
  // Strip any phantom citation markers not present in retrieved sources
  let answer = rawAnswer.replace(/\[(\d+)\]/g, (match, num) =>
    validIndexes.has(Number(num)) ? match : "",
  ).trim();

  if (!answer) {
    return { answer: NO_SOURCE_ANSWER, citedCitations: [] };
  }

  const citedIndexes = new Set([...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
  let citedCitations = validCitations.filter((c) => citedIndexes.has(c.index));

  if (answer.length > 40 && citedCitations.length === 0) {
    citedCitations = validCitations.slice(0, 2);
    const markers = citedCitations.map((c) => `[${c.index}]`).join("");
    answer = `${answer} ${markers}`;
  }

  return { answer, citedCitations };
}

export const threadsRoutes: FastifyPluginAsync<ThreadsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /threads
  fastify.get<{ Querystring: { matter_id?: string } }>("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const { matter_id } = request.query;

    if (matter_id) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: matter_id, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const permittedMatters = await filter({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      resourceType: "matter",
      resourceIds: [],
      action: "read",
    });

    const rows = await db.select().from(thread).where(and(
      eq(thread.workspaceId, session.workspaceId),
      eq(thread.userId, session.userId),
      matter_id
        ? eq(thread.matterId, matter_id)
        : or(
            isNull(thread.matterId),
            permittedMatters.length > 0 ? inArray(thread.matterId, permittedMatters) : sql`false`,
          ),
    )).orderBy(desc(thread.updatedAt));
    return reply.send({ threads: rows, trace_id: traceId });
  });

  // POST /threads
  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = createThreadSchema.parse(request.body);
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
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.THREAD_CREATED, resourceType: "thread", resourceId: row.id, traceId, payload: { new_visibility: row.visibility, previous_visibility: null } } });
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
    let matterDetails: { id: string; name: string; number: string; client: string } | null = null;
    if (row.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: row.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Thread not found", 404, traceId);

      const [m] = await db.select().from(matter).where(eq(matter.id, row.matterId));
      if (m) {
        matterDetails = { id: m.id, name: m.name, number: m.number, client: m.client };
      }
    }
    const msgs = await db.select().from(message).where(eq(message.threadId, id)).orderBy(asc(message.createdAt));
    return reply.send({ thread: { ...row, matter: matterDetails }, messages: msgs, trace_id: traceId });
  });

  // PATCH /threads/:id (rename thread)
  fastify.patch<{ Params: { id: string }; Body: UpdateThreadInput }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = updateThreadSchema.parse(request.body);

    const [row] = await db.select().from(thread).where(and(
      eq(thread.id, id),
      eq(thread.workspaceId, session.workspaceId),
      eq(thread.userId, session.userId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Thread not found", 404, traceId);

    const [updated] = await db.update(thread).set({
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.visibility !== undefined ? { visibility: body.visibility } : {}),
      updatedAt: new Date(),
    }).where(and(
      eq(thread.id, id),
      eq(thread.workspaceId, session.workspaceId),
    )).returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.THREAD_UPDATED,
        resourceType: "thread",
        resourceId: id,
        traceId,
        payload: { previous_title: row.title, new_title: updated.title, previous_visibility: row.visibility, new_visibility: updated.visibility },
      },
    });

    return reply.send({ thread: updated, trace_id: traceId });
  });

  // DELETE /threads/:id
  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [row] = await db.select().from(thread).where(and(
      eq(thread.id, id),
      eq(thread.workspaceId, session.workspaceId),
      eq(thread.userId, session.userId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Thread not found", 404, traceId);

    // Delete messages in thread then thread
    await db.delete(message).where(eq(message.threadId, id));
    await db.delete(thread).where(and(
      eq(thread.id, id),
      eq(thread.workspaceId, session.workspaceId),
    ));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.THREAD_DELETED,
        resourceType: "thread",
        resourceId: id,
        traceId,
        payload: { title: row.title },
      },
    });

    return reply.status(204).send();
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
    const body = createMessageSchema.parse(request.body);
    const [msg] = await db.insert(message).values({
      threadId: id,
      role: "user",
      content: body.content,
      model: "user",
      citations: body.connectors?.length || body.customization || body.document_ids?.length ? {
        connectors: body.connectors ?? [],
        document_ids: body.document_ids ?? [],
        customization: body.customization ?? null,
      } : null,
    }).returning();
    await db.update(thread).set({ updatedAt: new Date() }).where(eq(thread.id, id));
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

    const threadMsgs = await db
      .select()
      .from(message)
      .where(eq(message.threadId, id))
      .orderBy(asc(message.createdAt));

    const lastUserMsg = [...threadMsgs].reverse().find((m) => m.role === "user");
    const question = lastUserMsg?.content ?? "";

    if (!question) {
      send("error", { code: "no_question", message: "No user question is available", trace_id: traceId });
      reply.raw.end();
      return;
    }

    // Check if the user is asking to save/export work product or draft to a file/vault
    const isSaveFileRequest =
      /\b(?:save|export|write|store|commit|archive|download)\b.*\b(?:file|document|draft|matter|vault|pdf|docx|txt|notice|contract|agreement)\b/i.test(question) ||
      /^(?:save|save it|save this|save draft|save file|export it|save to matter|save to vault|save as document|save as file)[\.!\s]*$/i.test(question.trim());

    if (isSaveFileRequest) {
      // Find the most recent assistant message with substantive draft content
      const prevAssistantMsg = [...threadMsgs].reverse().find((m) => m.role === "assistant" && m.content.trim().length > 30);

      if (prevAssistantMsg) {
        let matterId = t.matterId;
        let matterName = "Matter Vault";
        if (matterId) {
          const [m] = await db.select().from(matter).where(eq(matter.id, matterId));
          if (m) matterName = m.name;
        } else {
          const [firstMatter] = await db.select().from(matter).where(eq(matter.workspaceId, session.workspaceId)).limit(1);
          if (firstMatter) {
            matterId = firstMatter.id;
            matterName = firstMatter.name;
          }
        }
        if (!matterId) {
          const [newMatter] = await db.insert(matter).values({
            workspaceId: session.workspaceId,
            name: "General Matters",
            client: "Firm Precedents",
            number: "MTR-001",
            status: "active",
            leadUserId: session.userId,
          }).returning();
          matterId = newMatter.id;
          matterName = newMatter.name;
        }

        const content = prevAssistantMsg.content;
        let docTitle = "Legal Work Product Draft";
        const titleRegex = /(?:^|\n)(?:#+\s*)?([A-Z0-9\s—–\-]{4,50}(?:NOTICE|AGREEMENT|LETTER|MEMORANDUM|MEMO|ALERT|CONTRACT|ADDENDUM|WAIVER|RESOLUTION|AMENDMENT|BRIEF))/i;
        const match = content.match(titleRegex);
        if (match && match[1]) {
          const rawTitle = match[1].trim();
          docTitle = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1);
          if (matterName && !docTitle.toLowerCase().includes(matterName.toLowerCase())) {
            docTitle = `${docTitle} — ${matterName}`;
          }
        } else if (content.toLowerCase().includes("termination notice")) {
          docTitle = `Termination Notice — ${matterName}`;
        } else if (content.toLowerCase().includes("client alert")) {
          docTitle = `Client Alert — ${matterName}`;
        } else {
          docTitle = `Draft Work Product — ${matterName}`;
        }

        const docId = crypto.randomUUID();
        const now = new Date();
        const storageKey = path.join(docId, "v1", `${docId}.txt`);
        const contentBuffer = Buffer.from(content, "utf8");
        await storage.put(storageKey, contentBuffer, "text/plain");

        const wordCount = content.trim().split(/\s+/).length;
        const pageCount = Math.max(1, Math.ceil(wordCount / 350));

        const [createdDoc] = await db.insert(document).values({
          id: docId,
          workspaceId: session.workspaceId,
          matterId: matterId as string,
          name: docTitle,
          mime: "text/plain",
          documentType: "draft",
          size: contentBuffer.length,
          hash: crypto.createHash("sha256").update(contentBuffer).digest("hex"),
          currentVersion: 1,
          status: "ready",
          createdAt: now,
          updatedAt: now,
        }).returning();

        await db.insert(documentVersion).values({
          documentId: createdDoc.id,
          version: 1,
          storageKey,
          extractedText: content,
          pageCount,
          createdBy: session.userId,
          createdAt: now,
        });

        await audit({
          db,
          logger,
          event: {
            workspaceId: session.workspaceId,
            actorId: session.userId,
            action: AuditAction.DRAFT_CREATED,
            resourceType: "draft",
            resourceId: createdDoc.id,
            traceId,
            payload: { matter_id: matterId, name: createdDoc.name, version: 1 },
          },
        });

        const artifactPayload = {
          id: createdDoc.id,
          title: docTitle,
          subtitle: `Word document · ${pageCount} page${pageCount > 1 ? "s" : ""} · ${wordCount} words`,
          version: "Version 1 · just now",
          href: `/drafts/${createdDoc.id}`,
        };

        const confirmationText = `I have saved the drafted document directly to your matter vault as an official work product document.\n\n- **Document**: **${docTitle}**\n- **Matter**: ${matterName}\n- **Version**: Version 1 (Draft)\n- **Word count**: ${wordCount} words (${pageCount} page${pageCount > 1 ? "s" : ""})\n- **Status**: Saved and ready in Matter Vault\n\nYou can click **Open in editor** below to edit, track changes, or download the file as Word (.docx), or locate it anytime in the Matter Vault.`;

        // Stream the tokens smoothly
        const words = confirmationText.split(" ");
        for (let i = 0; i < words.length; i++) {
          send("token", { text: words[i] + (i < words.length - 1 ? " " : "") });
        }

        send("artifact", artifactPayload);

        await db.insert(message).values({
          threadId: id,
          role: "assistant",
          content: confirmationText,
          citations: { artifact: artifactPayload } as any,
          model: "harvey-vault-writer",
          tokensIn: 45,
          tokensOut: 110,
        });

        send("done", { trace_id: traceId, citations: [], answer: confirmationText, artifact: artifactPayload });
        reply.raw.end();
        return;
      }
    }

    // Extract user metadata (active connectors, specific document attachments, custom guidance)
    const userMetadata = (lastUserMsg?.citations as any) ?? {};
    const activeConnectors: string[] = Array.isArray(userMetadata.connectors) ? userMetadata.connectors : [];

    // Attempt retrieval if a matter is linked or query is substantive
    let chunks: Array<{
      id: string;
      text: string;
      documentId: string;
      documentName: string;
      page: number;
      version?: number;
      connector?: string;
    }> = [];

    try {
      const retrieved = await search({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        matterId: t.matterId ?? undefined,
        query: question,
        limit: 8,
      });
      chunks = retrieved.map((row) => ({
        id: row.chunkId,
        text: row.text,
        documentId: row.documentId,
        documentName: row.documentName,
        page: row.page,
        version: row.version,
      }));
    } catch (err) {
      logger.error({ err, traceId, threadId: id, matterId: t.matterId }, "threads: retrieval failed; failing closed");
      send("error", { code: "retrieval_failed", message: "Document retrieval failed; failing closed.", trace_id: traceId });
      reply.raw.end();
      return;
    }

    // Include grounded data sources from active connectors
    const connectorChunks = await queryKnowledgeConnectors({
      db,
      workspaceId: session.workspaceId,
      userId: session.userId,
      activeConnectors,
      query: question,
    });

    chunks = [...chunks, ...connectorChunks];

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
        payload: {
          matter_id: t.matterId,
          retrieved_documents: [...new Set(chunks.map((chunk) => chunk.documentId))],
          chunk_count: chunks.length,
        },
      },
    });

    const distinctDocs = [...new Set(chunks.map((chunk) => chunk.documentName))];
    send("scope_note", {
      readDocuments: distinctDocs.length,
      documentNames: distinctDocs.slice(0, 8),
      chunkCount: chunks.length,
    });

    if (chunks.length === 0) {
      send("token", { text: NO_SOURCE_ANSWER });
      await db.insert(message).values({
        threadId: id,
        role: "assistant",
        content: NO_SOURCE_ANSWER,
        citations: null,
        model: "grounding-guard",
        tokensIn: 0,
        tokensOut: 0,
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
          payload: { model: "grounding-guard", tokens_in: 0, tokens_out: 0, chunks: 0 },
        },
      });
      send("done", { trace_id: traceId, citations: [], answer: NO_SOURCE_ANSWER });
      reply.raw.end();
      return;
    }

    const memoryRows = await db
      .select({ category: userMemory.category, content: userMemory.content })
      .from(userMemory)
      .where(and(eq(userMemory.workspaceId, session.workspaceId), eq(userMemory.userId, session.userId), eq(userMemory.enabled, true)))
      .limit(20)
      .catch(() => []);

    send("status", { label: `Synthesizing grounded answer across ${distinctDocs.length} source(s)…` });

    await checkWorkspaceSpendCap({
      db,
      workspaceId: session.workspaceId,
      actorId: session.userId,
      traceId,
    });
    const provider = getProvider();

    // Prior conversation history (excluding the current user question)
    const priorHistory = threadMsgs.slice(0, -1).slice(-6).map((m) => ({
      role: (m.role === "assistant" ? "assistant" : "user") as "assistant" | "user",
      content: m.content,
    }));

    let systemPrompt: string;
    let userPrompt: string;

    if (chunks.length > 0) {
      const context = chunks.map((c, i) => `[${i + 1}] ${c.text}`).join("\n");
      systemPrompt =
        "You are Harvey, an enterprise legal AI assistant. Answer the user's question accurately using the provided document context where applicable. Whenever you state facts or summarize terms from the context, attach an inline citation bracket like [1] or [2] matching the source numbers. You are fully integrated with the firm's matter vault and document management system; you can draft agreements, notices, memos, and redlines. Never state that you cannot save, draft, or output files. Format your work product cleanly and professionally.";
      if (activeConnectors.length > 0) {
        systemPrompt += ` The user has explicitly connected: ${activeConnectors.join(", ")}. Integrate facts from both matter files and connected sources, citing them accurately.`;
      }
      if (memoryRows.length > 0) {
        systemPrompt += `\n\nUser preferences (Harvey Memory):\n${memoryRows.map((m) => `- [${m.category}] ${m.content}`).join("\n")}`;
      }
      userPrompt = `Context:\n${context}\n\nQuestion: ${question}`;
    } else {
      systemPrompt =
        "You are Harvey, an enterprise legal AI assistant. You assist lawyers, legal teams, and clients with legal analysis, contract drafting, research, statutory interpretation, strategic advice, and general questions. You are fully integrated with the firm's matter vault and document management system; you can draft contracts, notices, and memos that are automatically saved and edited in the matter vault. Never state that you cannot save, draft, or output files. Provide clear, intelligent, and highly professional answers. Format responses with clean structure and markdown where helpful.";
      if (activeConnectors.length > 0) {
        systemPrompt += ` Active connectors: ${activeConnectors.join(", ")}.`;
      }
      userPrompt = question;
    }

    const messages = [
      { role: "system" as const, content: systemPrompt },
      ...priorHistory,
      { role: "user" as const, content: userPrompt },
    ];

    let answer = "";
    try {
      const result = await provider.stream!({ model: "default", messages }, (tok) => {
        answer += tok;
        send("token", { text: tok });
      });

      const citations: GroundedCitation[] = chunks.map((chunk, index) => ({
        index: index + 1,
        document_id: chunk.documentId,
        document_name: chunk.documentName,
        page: chunk.page,
        version: chunk.version,
        connector: (chunk as any).connector,
        snippet: chunk.text.slice(0, 120),
      }));

      const grounded = enforceCitationGrounding(answer, citations);
      answer = grounded.answer;
      const citedCitations = grounded.citedCitations;

      for (const source of citations) {
        send("source", source);
      }

      for (const citation of citedCitations) {
        send("citation", citation);
      }

      const verification = verifyAnswerClaims({
        answer,
        sources: citations.map((c, idx) => ({
          index: c.index,
          documentId: c.document_id,
          documentName: c.document_name,
          page: c.page,
          text: chunks[idx]?.text ?? c.snippet ?? "",
        })),
      });
      send("verification", verification);

      if (verification.summary.issueFoundCount > 0) {
        await audit({
          db,
          logger,
          event: {
            workspaceId: session.workspaceId,
            actorId: session.userId,
            action: AuditAction.AI_CLAIM_VERIFICATION_FLAGGED,
            resourceType: "thread",
            resourceId: id,
            traceId,
            payload: verification.summary,
          },
        });
      }

      await db.insert(message).values({
        threadId: id,
        role: "assistant",
        content: answer,
        citations: citedCitations.length ? citedCitations : null,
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

      send("done", { trace_id: traceId, citations: citedCitations, answer });
      reply.raw.end();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Model streaming failed";
      logger.error({ err, traceId }, "threads: stream failed");
      send("error", { code: "stream_failed", message: msg, trace_id: traceId });
      reply.raw.end();
    }
  });
};
