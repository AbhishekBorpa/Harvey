import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { matter, matterAcl } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { can, filter } from "@harvey/permissions";

const matterSchema = z.object({
  name: z.string().min(1).max(200),
  client: z.string().min(1).max(200),
  number: z.string().min(1).max(50),
  status: z.enum(["active", "archived", "closed"]).default("active"),
  lead_user_id: z.string().uuid().optional(),
});

const matterPatchSchema = matterSchema.partial();

function serializeMatter(m: typeof matter.$inferSelect) {
  return {
    id: m.id,
    name: m.name,
    client: m.client,
    number: m.number,
    status: m.status,
    workspace_id: m.workspaceId,
    lead_user_id: m.leadUserId,
    created_at: m.createdAt.toISOString(),
    updated_at: m.updatedAt.toISOString(),
  };
}

export interface MattersRoutesOptions {
  db: DbClient;
}

export const mattersRoutes: FastifyPluginAsync<MattersRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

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
  fastify.post<{ Body: z.infer<typeof matterSchema> }>(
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
  fastify.patch<{ Params: { id: string }; Body: z.infer<typeof matterPatchSchema> }>(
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
};
