import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, desc, eq, isNull } from "drizzle-orm";
import { notification } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { AppError, ErrorCode } from "@harvey/shared";

export interface NotificationsRoutesOptions {
  db: DbClient;
}

export const notificationsRoutes: FastifyPluginAsync<NotificationsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /notifications?unread_only=true
  fastify.get<{ Querystring: { unread_only?: string } }>("/", async (request) => {
    const session = requireSession(request);
    const conds = [
      eq(notification.workspaceId, session.workspaceId),
      eq(notification.userId, session.userId),
    ];
    if (request.query.unread_only === "true") {
      conds.push(isNull(notification.readAt));
    }

    const rows = await db
      .select()
      .from(notification)
      .where(and(...conds))
      .orderBy(desc(notification.createdAt))
      .limit(100);

    return {
      notifications: rows,
      unread_count: rows.filter((r) => !r.readAt).length,
    };
  });

  // POST /notifications/:id/read
  fastify.post<{ Params: { id: string } }>("/:id/read", async (request) => {
    const traceId = request.id;
    const session = requireSession(request);
    const [updated] = await db
      .update(notification)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notification.id, request.params.id),
          eq(notification.workspaceId, session.workspaceId),
          eq(notification.userId, session.userId),
        ),
      )
      .returning();

    if (!updated) throw new AppError(ErrorCode.NOT_FOUND, "Notification not found", 404, traceId);
    return { notification: updated };
  });

  // POST /notifications/read-all
  fastify.post("/read-all", async (request) => {
    const session = requireSession(request);
    await db
      .update(notification)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notification.workspaceId, session.workspaceId),
          eq(notification.userId, session.userId),
          isNull(notification.readAt),
        ),
      );
    return { ok: true };
  });
};
