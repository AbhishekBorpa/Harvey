import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import path from "node:path";
import crypto from "node:crypto";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { matter, matterAcl, document, documentVersion } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { can, filter } from "@harvey/permissions";
import { createStorage } from "@harvey/storage";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { uploadDocumentSchema } from "../documents/documents.schemas";
import {
  matterSchema,
  matterPatchSchema,
  serializeMatter,
  type MatterInput,
  type MatterPatchInput,
} from "./matters.schemas";

const storage = createStorage();

const matterAclInputSchema = z.object({
  principal_type: z.enum(["user", "group"]),
  principal_id: z.string().uuid(),
  level: z.enum(["view", "edit", "manage"]),
});

async function extractTextFromBuffer(name: string, mime: string, buf: Buffer): Promise<{ text: string; pageCount: number }> {
  let extractedText = "";
  let pageCount = 1;
  if (mime.startsWith("text/") || mime === "application/json") {
    extractedText = buf.toString("utf8");
    const pageNumbers: number[] = [];
    for (const m of extractedText.matchAll(/-- Page (\d+) --/g)) {
      pageNumbers.push(Number(m[1]));
    }
    if (pageNumbers.length > 0) {
      pageCount = Math.max(...pageNumbers);
    }
  } else if (mime === "application/pdf") {
    try {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: buf });
      const result = await parser.getText();
      const pages = result.pages ?? [];
      extractedText = pages
        .map((page: { num: number; text: string }) => `-- Page ${page.num} --\n${page.text}`)
        .join("\n\n");
      pageCount = result.total || pages.length || 1;
      await parser.destroy();
    } catch (e) {
      extractedText = `[pdf extraction failed: ${(e as Error).message}]`;
    }
  } else if (mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || mime === "application/msword") {
    try {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer: buf });
      extractedText = result.value ?? "";
      pageCount = Math.max(1, Math.ceil(extractedText.length / 4000));
    } catch (e) {
      extractedText = `[docx extraction failed: ${(e as Error).message}]`;
    }
  } else {
    extractedText = `[binary document: ${name}]`;
  }
  return { text: extractedText, pageCount };
}

export interface MattersRoutesOptions {
  db: DbClient;
}

export const mattersRoutes: FastifyPluginAsync<MattersRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  const redis = new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
  const ingestQueue = new Queue("ingest-document", { connection: redis });

  fastify.addHook("onClose", async () => {
    await ingestQueue.close();
    await redis.quit();
  });

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    }
    return session;
  }

  // GET /matters — list matters in the caller's workspace
  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);

    // Permissions resolve before retrieval: compute the permitted set first,
    // then search only inside it. No ACL rows means an empty list, not a 403.
    const permitted = await filter({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      resourceType: "matter",
      resourceIds: [],
      action: "read",
    });

    const rows =
      permitted.length === 0
        ? []
        : await db
            .select()
            .from(matter)
            .where(
              and(
                eq(matter.workspaceId, session.workspaceId),
                isNull(matter.deletedAt),
                inArray(matter.id, permitted),
              ),
            )
            .orderBy(asc(matter.createdAt));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.MATTER_LISTED,
        resourceType: "matter",
        traceId,
        payload: { count: rows.length },
      },
    });

    return reply.send({ matters: rows.map(serializeMatter), trace_id: traceId });
  });

  // POST /matters — create a matter (idempotency key required)
  fastify.post<{ Body: MatterInput }>(
    "/",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const session = requireSession(request);
      const idempotencyKey = request.headers["idempotency-key"];

      if (!idempotencyKey) {
        throw new AppError(
          ErrorCode.VALIDATION_ERROR,
          "Idempotency-Key required",
          400,
          traceId,
        );
      }

      const body = matterSchema.parse(request.body);

      // Matter + creator ACL + audit commit together: a matter the creator
      // cannot see, or a matter with no audit row, is both unacceptable.
      const created = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(matter)
          .values({
            workspaceId: session.workspaceId,
            name: body.name,
            client: body.client,
            number: body.number,
            status: body.status,
            leadUserId: body.lead_user_id ?? session.userId,
          })
          .returning();

        await tx.insert(matterAcl).values({
          matterId: row.id,
          principalType: "user",
          principalId: session.userId,
          level: "manage",
        });

        await audit({
          db: tx as unknown as DbClient,
          logger,
          event: {
            workspaceId: session.workspaceId,
            actorId: session.userId,
            action: AuditAction.MATTER_CREATED,
            resourceType: "matter",
            resourceId: row.id,
            traceId,
            payload: {
              name: row.name,
              client: row.client,
              number: row.number,
              idempotency_key: String(idempotencyKey),
            },
          },
        });

        return row;
      });

      logger.info({ traceId, matterId: created.id, name: created.name }, "matters.created");

      return reply.status(201).send({ ...serializeMatter(created), trace_id: traceId });
    },
  );

  // GET /matters/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [row] = await db
      .select()
      .from(matter)
      .where(
        and(
          eq(matter.id, id),
          eq(matter.workspaceId, session.workspaceId),
          isNull(matter.deletedAt),
        ),
      );

    if (!row) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "matter", id, workspaceId: session.workspaceId },
    });

    // 404, not 403: the caller has no proof this matter exists, so do not
    // confirm it. Permission failures must not leak existence.
    if (!allowed) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.MATTER_VIEWED,
        resourceType: "matter",
        resourceId: id,
        traceId,
      },
    });

    return reply.send({ ...serializeMatter(row), trace_id: traceId });
  });

  // PATCH /matters/:id
  fastify.patch<{ Params: { id: string }; Body: MatterPatchInput }>(
    "/:id",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const session = requireSession(request);
      const id = z.string().uuid().parse(request.params.id);

      const [existing] = await db
        .select()
        .from(matter)
        .where(
          and(
            eq(matter.id, id),
            eq(matter.workspaceId, session.workspaceId),
            isNull(matter.deletedAt),
          ),
        );

      if (!existing) {
        throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
      }

      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "write",
        resource: { type: "matter", id, workspaceId: session.workspaceId },
      });

      if (!allowed) {
        throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
      }

      const body = matterPatchSchema.parse(request.body);

      const [updated] = await db
        .update(matter)
        .set({
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.client !== undefined ? { client: body.client } : {}),
          ...(body.number !== undefined ? { number: body.number } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.lead_user_id !== undefined ? { leadUserId: body.lead_user_id } : {}),
          updatedAt: new Date(),
        })
        .where(eq(matter.id, id))
        .returning();

      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.MATTER_UPDATED,
          resourceType: "matter",
          resourceId: id,
          traceId,
          payload: body,
        },
      });

      return reply.send({ ...serializeMatter(updated), trace_id: traceId });
    },
  );

  // DELETE /matters/:id
  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [existing] = await db
      .select()
      .from(matter)
      .where(
        and(
          eq(matter.id, id),
          eq(matter.workspaceId, session.workspaceId),
          isNull(matter.deletedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "manage",
      resource: { type: "matter", id, workspaceId: session.workspaceId },
    });

    if (!allowed) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const [deleted] = await db
      .update(matter)
      .set({
        deletedAt: new Date(),
        status: "closed",
        updatedAt: new Date(),
      })
      .where(eq(matter.id, id))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.MATTER_DELETED,
        resourceType: "matter",
        resourceId: id,
        traceId,
      },
    });

    return reply.send({ ...serializeMatter(deleted), trace_id: traceId });
  });

  // GET /matters/:id/documents
  fastify.get<{ Params: { id: string } }>("/:id/documents", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [existing] = await db
      .select()
      .from(matter)
      .where(
        and(
          eq(matter.id, id),
          eq(matter.workspaceId, session.workspaceId),
          isNull(matter.deletedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "matter", id, workspaceId: session.workspaceId },
    });

    if (!allowed) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const permitted = await filter({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      resourceType: "document",
      resourceIds: [],
      action: "read",
    });

    const rows = permitted.length
      ? await db
          .select()
          .from(document)
          .where(
            and(
              eq(document.workspaceId, session.workspaceId),
              eq(document.matterId, id),
              isNull(document.deletedAt),
              inArray(document.id, permitted),
            ),
          )
          .orderBy(asc(document.createdAt))
      : [];

    return reply.send({ documents: rows, trace_id: traceId });
  });

  // POST /matters/:id/documents
  fastify.post<{ Params: { id: string } }>("/:id/documents", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const matterId = z.string().uuid().parse(request.params.id);

    const [existing] = await db
      .select()
      .from(matter)
      .where(
        and(
          eq(matter.id, matterId),
          eq(matter.workspaceId, session.workspaceId),
          isNull(matter.deletedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "write",
      resource: { type: "matter", id: matterId, workspaceId: session.workspaceId },
    });

    if (!allowed) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    let name = "unnamed";
    let mime = "application/octet-stream";
    let buf: Buffer;

    if (request.isMultipart()) {
      const filePart: any = await request.file();
      if (!filePart) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, "No file part in multipart request", 400, traceId);
      }
      buf = await filePart.toBuffer();
      name = filePart.filename ?? "unnamed";
      mime = filePart.mimetype ?? "application/octet-stream";
    } else {
      const body = uploadDocumentSchema.parse(request.body);
      name = body.name;
      mime = body.mime;
      buf = Buffer.from(body.content_base64, "base64");
    }

    const hash = crypto.createHash("sha256").update(buf).digest("hex");

    const [doc] = await db
      .insert(document)
      .values({
        workspaceId: session.workspaceId,
        matterId,
        name,
        mime,
        size: buf.length,
        hash,
        currentVersion: 1,
        status: "processing",
      })
      .returning();

    const storageKey = path.join(doc.id, "v1", name);
    await storage.put(storageKey, buf, mime);

    const { text: extractedText, pageCount } = await extractTextFromBuffer(name, mime, buf);

    const [ver] = await db
      .insert(documentVersion)
      .values({
        documentId: doc.id,
        version: 1,
        storageKey,
        extractedText,
        pageCount,
        createdBy: session.userId as any,
      })
      .returning();

    await ingestQueue.add("ingest", { documentId: doc.id, version: 1 }, { jobId: doc.id });

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.DOCUMENT_UPLOADED,
        resourceType: "document",
        resourceId: doc.id,
        traceId,
        payload: { name, size: buf.length, mime },
      },
    });

    return reply.status(201).send({
      document: doc,
      version: ver,
      status: "processing",
      trace_id: traceId,
    });
  });

  // GET /matters/:id/acls
  fastify.get<{ Params: { id: string } }>("/:id/acls", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [existing] = await db
      .select()
      .from(matter)
      .where(
        and(
          eq(matter.id, id),
          eq(matter.workspaceId, session.workspaceId),
          isNull(matter.deletedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "matter", id, workspaceId: session.workspaceId },
    });

    if (!allowed) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const rows = await db
      .select()
      .from(matterAcl)
      .where(eq(matterAcl.matterId, id))
      .orderBy(asc(matterAcl.createdAt));

    return reply.send({ acls: rows, trace_id: traceId });
  });

  // POST /matters/:id/acls
  fastify.post<{ Params: { id: string } }>("/:id/acls", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [existing] = await db
      .select()
      .from(matter)
      .where(
        and(
          eq(matter.id, id),
          eq(matter.workspaceId, session.workspaceId),
          isNull(matter.deletedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "manage",
      resource: { type: "matter", id, workspaceId: session.workspaceId },
    });

    if (!allowed) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const body = matterAclInputSchema.parse(request.body);

    const [existingAcl] = await db
      .select()
      .from(matterAcl)
      .where(
        and(
          eq(matterAcl.matterId, id),
          eq(matterAcl.principalType, body.principal_type),
          eq(matterAcl.principalId, body.principal_id),
        ),
      );

    let aclRow;
    if (existingAcl) {
      [aclRow] = await db
        .update(matterAcl)
        .set({
          level: body.level,
          updatedAt: new Date(),
        })
        .where(eq(matterAcl.id, existingAcl.id))
        .returning();
    } else {
      [aclRow] = await db
        .insert(matterAcl)
        .values({
          matterId: id,
          principalType: body.principal_type,
          principalId: body.principal_id,
          level: body.level,
        })
        .returning();
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.MATTER_UPDATED,
        resourceType: "matter",
        resourceId: id,
        traceId,
        payload: {
          acl_action: "grant",
          principal_type: body.principal_type,
          principal_id: body.principal_id,
          level: body.level,
        },
      },
    });

    return reply.status(201).send({ acl: aclRow, trace_id: traceId });
  });

  // DELETE /matters/:id/acls/:aclId
  fastify.delete<{ Params: { id: string; aclId: string } }>("/:id/acls/:aclId", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const aclId = z.string().uuid().parse(request.params.aclId);

    const [existing] = await db
      .select()
      .from(matter)
      .where(
        and(
          eq(matter.id, id),
          eq(matter.workspaceId, session.workspaceId),
          isNull(matter.deletedAt),
        ),
      );

    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "manage",
      resource: { type: "matter", id, workspaceId: session.workspaceId },
    });

    if (!allowed) {
      throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const [existingAcl] = await db
      .select()
      .from(matterAcl)
      .where(
        and(
          eq(matterAcl.id, aclId),
          eq(matterAcl.matterId, id),
        ),
      );

    if (!existingAcl) {
      throw new AppError(ErrorCode.NOT_FOUND, "ACL entry not found", 404, traceId);
    }

    await db.delete(matterAcl).where(eq(matterAcl.id, aclId));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.MATTER_UPDATED,
        resourceType: "matter",
        resourceId: id,
        traceId,
        payload: {
          acl_action: "revoke",
          acl_id: aclId,
          principal_type: existingAcl.principalType,
          principal_id: existingAcl.principalId,
        },
      },
    });

    return reply.send({ ok: true, trace_id: traceId });
  });
};
