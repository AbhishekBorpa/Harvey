import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import crypto from "node:crypto";
import { document, documentComment, notification, user } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { can } from "@harvey/permissions";
import { AppError, ErrorCode, logger } from "@harvey/shared";

export interface CommentsRoutesOptions {
  db: DbClient;
}

export function extractMentionTokens(body: string): string[] {
  const tokens = new Set<string>();
  for (const m of body.matchAll(/@([a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|[a-zA-Z0-9._-]{2,})/g)) {
    if (m[1]) tokens.add(m[1].toLowerCase());
  }
  return [...tokens];
}

const createCommentSchema = z.object({
  document_id: z.string().uuid(),
  version: z.number().int().positive().optional(),
  page: z.number().int().positive().default(1),
  parent_comment_id: z.string().uuid().optional(),
  anchor: z.record(z.unknown()).optional(),
  body: z.string().min(1).max(5000),
});

export const commentsRoutes: FastifyPluginAsync<CommentsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /comments?document_id=...
  fastify.get<{ Querystring: { document_id?: string } }>("/", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const documentId = z.string().uuid().parse(request.query.document_id);

    const [doc] = await db
      .select()
      .from(document)
      .where(and(eq(document.id, documentId), eq(document.workspaceId, session.workspaceId), isNull(document.deletedAt)));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "matter", id: doc.matterId, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);

    const rows = await db
      .select()
      .from(documentComment)
      .where(
        and(
          eq(documentComment.workspaceId, session.workspaceId),
          eq(documentComment.documentId, doc.id),
          isNull(documentComment.deletedAt),
        ),
      )
      .orderBy(asc(documentComment.createdAt));

    return { comments: rows };
  });

  // POST /comments — create comment/annotation and notify permitted @mentioned users
  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = createCommentSchema.parse(request.body);

    const [doc] = await db
      .select()
      .from(document)
      .where(and(eq(document.id, body.document_id), eq(document.workspaceId, session.workspaceId), isNull(document.deletedAt)));
    if (!doc) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "read",
      resource: { type: "matter", id: doc.matterId, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);

    // Resolve @mentions strictly to workspace users who ALSO have read permission on doc.matterId
    const tokens = extractMentionTokens(body.body);
    const permittedMentionIds: string[] = [];

    if (tokens.length > 0) {
      const wsUsers = await db
        .select({ id: user.id, email: user.email, name: user.name })
        .from(user)
        .where(and(eq(user.workspaceId, session.workspaceId), eq(user.status, "active"), isNull(user.deletedAt)));

      for (const u of wsUsers) {
        if (u.id === session.userId) continue;
        const emailLower = u.email.toLowerCase();
        const localLower = emailLower.split("@")[0] ?? "";
        const nameSlug = u.name.toLowerCase().replace(/\s+/g, ".");
        if (!tokens.some((t) => t === emailLower || t === localLower || t === nameSlug)) continue;

        const targetPermitted = await can({
          db,
          logger,
          user: { id: u.id, workspaceId: session.workspaceId },
          action: "read",
          resource: { type: "matter", id: doc.matterId, workspaceId: session.workspaceId },
        });
        if (targetPermitted) {
          permittedMentionIds.push(u.id);
        }
      }
    }

    const [created] = await db
      .insert(documentComment)
      .values({
        workspaceId: session.workspaceId,
        matterId: doc.matterId,
        documentId: doc.id,
        version: body.version ?? doc.currentVersion,
        page: body.page,
        parentCommentId: body.parent_comment_id ?? null,
        anchor: body.anchor ?? {},
        body: body.body,
        mentions: permittedMentionIds,
        createdBy: session.userId,
      })
      .returning();

    for (const targetUserId of permittedMentionIds) {
      await db.insert(notification).values({
        workspaceId: session.workspaceId,
        userId: targetUserId,
        kind: "mention",
        title: `Mentioned in ${doc.name} (p. ${body.page})`,
        body: body.body.slice(0, 200),
        resourceType: "document_comment",
        resourceId: created.id,
      });

      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.NOTIFICATION_CREATED,
          resourceType: "notification",
          resourceId: created.id,
          traceId,
          payload: { recipient_id: targetUserId, kind: "mention" },
        },
      });
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.COMMENT_CREATED,
        resourceType: "document_comment",
        resourceId: created.id,
        traceId,
        payload: { document_id: doc.id, page: body.page, mentions_count: permittedMentionIds.length },
      },
    });

    return reply.status(201).send({ comment: created });
  });

  // PATCH /comments/:id/resolve
  fastify.patch<{ Params: { id: string } }>("/:id/resolve", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);

    const [existing] = await db
      .select()
      .from(documentComment)
      .where(and(eq(documentComment.id, request.params.id), eq(documentComment.workspaceId, session.workspaceId), isNull(documentComment.deletedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Comment not found", 404, traceId);

    const canManage =
      existing.createdBy === session.userId ||
      (await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "manage",
        resource: { type: "matter", id: existing.matterId, workspaceId: session.workspaceId },
      }));
    if (!canManage) throw new AppError(ErrorCode.FORBIDDEN, "Not permitted to resolve this comment", 403, traceId);

    const [updated] = await db
      .update(documentComment)
      .set({ resolvedAt: new Date(), updatedAt: new Date() })
      .where(eq(documentComment.id, existing.id))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.COMMENT_RESOLVED,
        resourceType: "document_comment",
        resourceId: existing.id,
        traceId,
      },
    });

    return { comment: updated };
  });

  // DELETE /comments/:id
  fastify.delete<{ Params: { id: string } }>("/:id", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);

    const [existing] = await db
      .select()
      .from(documentComment)
      .where(and(eq(documentComment.id, request.params.id), eq(documentComment.workspaceId, session.workspaceId), isNull(documentComment.deletedAt)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Comment not found", 404, traceId);

    const canManage =
      existing.createdBy === session.userId ||
      (await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "manage",
        resource: { type: "matter", id: existing.matterId, workspaceId: session.workspaceId },
      }));
    if (!canManage) throw new AppError(ErrorCode.FORBIDDEN, "Not permitted to delete this comment", 403, traceId);

    await db
      .update(documentComment)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(documentComment.id, existing.id));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.COMMENT_DELETED,
        resourceType: "document_comment",
        resourceId: existing.id,
        traceId,
      },
    });

    return { deleted: true, id: existing.id };
  });
};
