import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, asc, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { chunk, document, documentVersion, guidanceRule, matter } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { AuditAction, audit } from "@harvey/audit";
import { createDraftSchema, updateDraftSchema } from "./drafts.schemas";
import { verifyDraftCitations } from "./cite-check";
import { reviewDraftAgainstPlaybook } from "./playbook-review";
import { can, filter } from "@harvey/permissions";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const STORAGE_DIR = process.env["UPLOAD_DIR"] ?? "./uploads";

function computeLineDiff(textA: string, textB: string) {
  const linesA = textA.split("\n");
  const linesB = textB.split("\n");
  const m = linesA.length;
  const n = linesB.length;
  if (m > 2000 || n > 2000) {
    return {
      identical: textA === textB,
      stats: {
        added: m > n ? 0 : n - m,
        removed: m > n ? m - n : 0,
        unchanged: Math.min(m, n),
      },
      changes: [{ type: "modified", line: `Diff too large (${m} vs ${n} lines)` }],
    };
  }
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      if (linesA[i] === linesB[j]) {
        dp[i + 1][j + 1] = dp[i][j] + 1;
      } else {
        dp[i + 1][j + 1] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }
  let i = m;
  let j = n;
  const changes: Array<{ type: "added" | "removed" | "unchanged"; line: string }> = [];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && linesA[i - 1] === linesB[j - 1]) {
      changes.push({ type: "unchanged", line: linesA[i - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      changes.push({ type: "added", line: linesB[j - 1] });
      j--;
    } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
      changes.push({ type: "removed", line: linesA[i - 1] });
      i--;
    }
  }
  changes.reverse();
  return {
    identical: textA === textB,
    stats: {
      added: changes.filter((c) => c.type === "added").length,
      removed: changes.filter((c) => c.type === "removed").length,
      unchanged: changes.filter((c) => c.type === "unchanged").length,
    },
    changes,
  };
}

export interface DraftsRoutesOptions {
  db: DbClient;
}

export const draftsRoutes: FastifyPluginAsync<DraftsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const permittedDocumentIds = await filter({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      resourceType: "document",
      resourceIds: [],
      action: "read",
    });
    const drafts = permittedDocumentIds.length
      ? await db.select({
          id: document.id,
          name: document.name,
          matterId: document.matterId,
          matterName: matter.name,
          status: document.status,
          currentVersion: document.currentVersion,
          size: document.size,
          createdAt: document.createdAt,
          updatedAt: document.updatedAt,
        }).from(document)
          .innerJoin(matter, and(
            eq(document.matterId, matter.id),
            eq(matter.workspaceId, session.workspaceId),
          ))
          .where(and(
            eq(document.workspaceId, session.workspaceId),
            eq(document.documentType, "draft"),
            isNull(document.deletedAt),
            inArray(document.id, permittedDocumentIds),
          ))
          .orderBy(desc(document.updatedAt))
      : [];
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.DRAFT_LISTED,
        resourceType: "draft",
        traceId,
        payload: { count: drafts.length },
      },
    });
    return reply.send({ drafts, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = createDraftSchema.parse(request.body);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "write",
      resource: { type: "matter", id: body.matter_id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);

    const id = crypto.randomUUID();
    const now = new Date();
    const storageDir = path.join(STORAGE_DIR, id, "v1");
    const storageKey = path.join(storageDir, `${id}.txt`);
    const content = Buffer.from(body.content_text, "utf8");
    fs.mkdirSync(storageDir, { recursive: true });
    fs.writeFileSync(storageKey, content);

    const result = await db.transaction(async (tx) => {
      const [created] = await tx.insert(document).values({
        id,
        workspaceId: session.workspaceId,
        matterId: body.matter_id,
        name: body.title,
        mime: "text/plain",
        documentType: "draft",
        size: content.length,
        hash: crypto.createHash("sha256").update(content).digest("hex"),
        currentVersion: 1,
        status: "ready",
        createdAt: now,
        updatedAt: now,
      }).returning();
      const [version] = await tx.insert(documentVersion).values({
        documentId: created.id,
        version: 1,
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
          action: AuditAction.DRAFT_CREATED,
          resourceType: "draft",
          resourceId: created.id,
          traceId,
          payload: { matter_id: body.matter_id, version: version.version, name: created.name },
        },
      });
      return { document: created, version };
    });

    return reply.status(201).send({
      document: {
        id: result.document.id,
        name: result.document.name,
        matterId: result.document.matterId,
        documentType: result.document.documentType,
        currentVersion: result.document.currentVersion,
        status: result.document.status,
        createdAt: result.document.createdAt,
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

  fastify.get<{ Params: { id: string }; Querystring: { version?: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      eq(document.documentType, "draft"),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    const requestedVer = request.query.version ? parseInt(request.query.version, 10) : doc.currentVersion;
    const [ver] = await db.select().from(documentVersion).where(and(
      eq(documentVersion.documentId, doc.id),
      eq(documentVersion.version, requestedVer),
    ));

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
        payload: { version: requestedVer },
      },
    });

    return reply.send({
      document: doc,
      version: ver ?? null,
      trace_id: traceId,
    });
  });

  fastify.patch<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = updateDraftSchema.parse(request.body);

    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      eq(document.documentType, "draft"),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "write",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    let expectedVersion = doc.currentVersion;
    if (body.content_text !== undefined) {
      const rawIfMatch = request.headers["if-match"];
      const ifMatch = Array.isArray(rawIfMatch) ? rawIfMatch[0] : rawIfMatch;
      const versionMatch = ifMatch?.match(/^(?:"(\d+)"|(\d+))$/);
      if (!versionMatch) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, "If-Match document version required when updating content", 428, traceId);
      }
      expectedVersion = Number(versionMatch[1] ?? versionMatch[2]);
      if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, "If-Match document version is invalid", 400, traceId);
      }
    }

    const result = await db.transaction(async (tx) => {
      const now = new Date();
      let newVersionRecord: typeof documentVersion.$inferSelect | undefined;

      if (body.content_text !== undefined) {
        const nextVersion = expectedVersion + 1;
        const contentBuf = Buffer.from(body.content_text, "utf8");
        const bodyHash = crypto.createHash("sha256").update(contentBuf).digest("hex");
        const storageDir = path.join(STORAGE_DIR, doc.id, `v${nextVersion}`);
        const storageKey = path.join(storageDir, `${doc.id}.txt`);
        fs.mkdirSync(storageDir, { recursive: true });
        fs.writeFileSync(storageKey, contentBuf);

        const [updatedDoc] = await tx.update(document).set({
          name: body.title ?? doc.name,
          currentVersion: nextVersion,
          status: "ready",
          size: contentBuf.length,
          hash: bodyHash,
          updatedAt: now,
        }).where(and(
          eq(document.id, doc.id),
          eq(document.workspaceId, session.workspaceId),
          eq(document.currentVersion, expectedVersion),
          isNull(document.deletedAt),
        )).returning();

        if (!updatedDoc) {
          const [current] = await tx.select({ id: document.id }).from(document).where(and(
            eq(document.id, doc.id),
            eq(document.workspaceId, session.workspaceId),
            isNull(document.deletedAt),
          ));
          if (!current) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);
          throw new AppError(ErrorCode.CONFLICT, "Draft was modified by another session; reload before saving", 409, traceId);
        }

        const [createdVer] = await tx.insert(documentVersion).values({
          documentId: doc.id,
          version: nextVersion,
          storageKey,
          extractedText: body.content_text,
          pageCount: Math.max(1, Math.ceil(body.content_text.length / 4000)),
          createdBy: session.userId,
          createdAt: now,
        }).returning();
        newVersionRecord = createdVer;

        await audit({
          db: tx,
          logger,
          event: {
            workspaceId: session.workspaceId,
            actorId: session.userId,
            action: AuditAction.DRAFT_UPDATED,
            resourceType: "draft",
            resourceId: doc.id,
            traceId,
            payload: {
              version: nextVersion,
              name: updatedDoc.name,
              contentUpdated: true,
            },
          },
        });

        return { document: updatedDoc, version: newVersionRecord };
      } else {
        const [updatedDoc] = await tx.update(document).set({
          name: body.title!,
          updatedAt: now,
        }).where(and(
          eq(document.id, doc.id),
          eq(document.workspaceId, session.workspaceId),
          isNull(document.deletedAt),
        )).returning();

        await audit({
          db: tx,
          logger,
          event: {
            workspaceId: session.workspaceId,
            actorId: session.userId,
            action: AuditAction.DRAFT_UPDATED,
            resourceType: "draft",
            resourceId: doc.id,
            traceId,
            payload: {
              name: updatedDoc.name,
              contentUpdated: false,
            },
          },
        });

        return { document: updatedDoc, version: undefined };
      }
    });

    return reply.send({
      document: result.document,
      version: result.version,
      trace_id: traceId,
    });
  });

  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      eq(document.documentType, "draft"),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "manage",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    const now = new Date();
    await db.update(document).set({
      deletedAt: now,
      status: "deleted",
      updatedAt: now,
    }).where(eq(document.id, id));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.DRAFT_DELETED,
        resourceType: "draft",
        resourceId: id,
        traceId,
        payload: { name: doc.name, matterId: doc.matterId },
      },
    });

    return reply.send({ ok: true, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string } }>("/:id/versions", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      eq(document.documentType, "draft"),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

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

    return reply.send({ versions, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string }; Querystring: { from: string; to: string } }>("/:id/diff", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const fromVer = parseInt(request.query.from, 10);
    const toVer = parseInt(request.query.to, 10);
    if (!Number.isSafeInteger(fromVer) || !Number.isSafeInteger(toVer)) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Query parameters 'from' and 'to' must be valid integers", 400, traceId);
    }

    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      eq(document.documentType, "draft"),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    const [verFrom, verTo] = await Promise.all([
      db.select().from(documentVersion).where(and(
        eq(documentVersion.documentId, doc.id),
        eq(documentVersion.version, fromVer),
      )).then((r) => r[0]),
      db.select().from(documentVersion).where(and(
        eq(documentVersion.documentId, doc.id),
        eq(documentVersion.version, toVer),
      )).then((r) => r[0]),
    ]);

    if (!verFrom || !verTo) {
      throw new AppError(ErrorCode.NOT_FOUND, "One or both requested versions not found", 404, traceId);
    }

    const diff = computeLineDiff(verFrom.extractedText ?? "", verTo.extractedText ?? "");

    return reply.send({
      draftId: doc.id,
      fromVersion: fromVer,
      toVersion: toVer,
      diff,
      trace_id: traceId,
    });
  });

  fastify.post<{ Params: { id: string } }>("/:id/cite-check", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = z
      .object({
        content: z.string().optional(),
      })
      .optional()
      .parse(request.body ?? {});

    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      eq(document.documentType, "draft"),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    let textToCheck = body?.content;
    if (textToCheck === undefined) {
      const [ver] = await db.select().from(documentVersion).where(and(
        eq(documentVersion.documentId, doc.id),
        eq(documentVersion.version, doc.currentVersion),
      ));
      textToCheck = ver?.extractedText ?? "";
    }

    // Permission-first: fetch candidate documents in workspace (or draft's matter), then filter before reading chunks
    const candidates = await db
      .select({
        id: document.id,
        workspaceId: document.workspaceId,
        matterId: document.matterId,
        name: document.name,
        currentVersion: document.currentVersion,
      })
      .from(document)
      .where(and(
        eq(document.workspaceId, session.workspaceId),
        ne(document.id, doc.id),
        isNull(document.deletedAt),
        ...(doc.matterId ? [eq(document.matterId, doc.matterId)] : []),
      ));

    const permittedIdsList = await filter({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resourceType: "document",
      resourceIds: candidates.map((c) => c.id),
    });

    const permittedIds = new Set(permittedIdsList);
    const scopedDocs = candidates.filter((c) => permittedIds.has(c.id));

    const docChunks =
      scopedDocs.length > 0
        ? await db
            .select({
              documentId: chunk.documentId,
              version: chunk.version,
              page: chunk.page,
              text: chunk.text,
            })
            .from(chunk)
            .where(inArray(chunk.documentId, scopedDocs.map((d) => d.id)))
            .orderBy(asc(chunk.page), asc(chunk.ord))
        : [];

    const versionByDoc = new Map(scopedDocs.map((d) => [d.id, d.currentVersion]));
    const activeChunks = docChunks.filter((c) => c.version === versionByDoc.get(c.documentId));

    const result = verifyDraftCitations({
      text: textToCheck,
      docs: scopedDocs.map((d) => ({
        id: d.id,
        matterId: d.matterId,
        name: d.name,
        currentVersion: d.currentVersion,
      })),
      chunks: activeChunks.map((c) => ({
        documentId: c.documentId,
        page: c.page,
        text: c.text,
      })),
    });

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "draft.cite_checked",
        resourceType: "draft",
        resourceId: doc.id,
        traceId,
        payload: {
          total: result.summary.total,
          verified: result.summary.verified,
          needs_review: result.summary.needs_review,
          issue_found: result.summary.issue_found,
        },
      },
    });

    return reply.send({
      draftId: doc.id,
      summary: result.summary,
      findings: result.findings,
      trace_id: traceId,
    });
  });

  fastify.post<{ Params: { id: string } }>("/:id/playbook-review", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = z
      .object({
        playbookId: z.enum(["msa", "nda", "dpa"]).optional().default("msa"),
        content: z.string().optional(),
      })
      .optional()
      .parse(request.body ?? {});

    const [doc] = await db.select().from(document).where(and(
      eq(document.id, id),
      eq(document.workspaceId, session.workspaceId),
      eq(document.documentType, "draft"),
      isNull(document.deletedAt),
    ));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "document", id: doc.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Draft not found", 404, traceId);

    let textToReview = body?.content;
    if (textToReview === undefined) {
      const [ver] = await db.select().from(documentVersion).where(and(
        eq(documentVersion.documentId, doc.id),
        eq(documentVersion.version, doc.currentVersion),
      ));
      textToReview = ver?.extractedText ?? "";
    }

    const activeGuidance = await db
      .select({
        id: guidanceRule.id,
        title: guidanceRule.title,
        ruleText: guidanceRule.body,
      })
      .from(guidanceRule)
      .where(and(eq(guidanceRule.workspaceId, session.workspaceId), eq(guidanceRule.enabled, true)));

    const result = reviewDraftAgainstPlaybook({
      text: textToReview,
      playbookId: body?.playbookId ?? "msa",
      guidanceRules: activeGuidance,
    });

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "draft.playbook_reviewed",
        resourceType: "draft",
        resourceId: doc.id,
        traceId,
        payload: {
          playbook_id: result.playbook.id,
          total: result.summary.total,
          compliant: result.summary.compliant,
          deviation: result.summary.deviation,
          missing: result.summary.missing,
        },
      },
    });

    return reply.send({
      draftId: doc.id,
      playbook: result.playbook,
      summary: result.summary,
      findings: result.findings,
      trace_id: traceId,
    });
  });
};
