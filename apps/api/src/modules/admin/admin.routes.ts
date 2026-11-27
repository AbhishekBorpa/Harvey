import { FastifyPluginAsync, FastifyRequest } from "fastify";
import crypto from "node:crypto";
import { and, asc, eq, isNull, desc, gte, lte, sql, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  user, group, groupMember, matter, auditEvent, workspaceConnector,
  workspace, document, guidanceRule, libraryItem, model, routingRule,
  sharedSpaceApproval, thread, message, reviewTable, run, matterFact, userMemory,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { can } from "@harvey/permissions";
import { answerAnalyticsQuestion, computeRoi, type AnalyticsSnapshot } from "./analytics";
import { syncDmsConnectorToMatter } from "./dms-sync";
import {
  inviteUserSchema,
  updateUserSchema,
  updateConnectorSchema,
  createGroupSchema,
  updateGroupSchema,
  addGroupMemberSchema,
  type InviteUserInput,
  type UpdateUserInput,
  type UpdateConnectorInput,
  type CreateGroupInput,
  type UpdateGroupInput,
  type AddGroupMemberInput,
  type AuditQueryInput,
} from "./admin.schemas";

export interface AdminRoutesOptions {
  db: DbClient;
}

export const adminRoutes: FastifyPluginAsync<AdminRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  async function requireAdmin(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    const [u] = await db.select().from(user).where(eq(user.id, session.userId));
    if (!u || !["owner", "admin"].includes(u.role)) {
      throw new AppError(ErrorCode.FORBIDDEN, "Admin role required", 403, request.id);
    }
    return session;
  }

  // GET /admin/users — list users with role and status
  fastify.get("/users", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const rows = await db
      .select()
      .from(user)
      .where(and(eq(user.workspaceId, session.workspaceId), isNull(user.deletedAt)))
      .orderBy(asc(user.createdAt));

    return reply.send({
      users: rows.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        status: u.status,
        idp_subject: u.idpSubject,
        created_at: u.createdAt,
      })),
      trace_id: traceId,
    });
  });

  // POST /admin/users/invite — invite a new firm user
  fastify.post<{ Body: InviteUserInput }>("/users/invite", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = inviteUserSchema.parse(request.body);

    const [existing] = await db
      .select()
      .from(user)
      .where(and(eq(user.email, body.email), eq(user.workspaceId, session.workspaceId)));

    if (existing) {
      throw new AppError(ErrorCode.CONFLICT, "User with this email already exists", 409, traceId);
    }

    const [row] = await db
      .insert(user)
      .values({
        workspaceId: session.workspaceId,
        email: body.email,
        name: body.name ?? body.email.split("@")[0],
        role: body.role ?? "member",
        status: "invited",
        idpSubject: `stub|${body.email}`,
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.USER_INVITED,
        resourceType: "user",
        resourceId: row.id,
        traceId,
        payload: { email: body.email, role: row.role },
      },
    });

    return reply.status(201).send({ user: row, trace_id: traceId });
  });

  // PATCH /admin/users/:id — update user role, name, or active status
  fastify.patch<{ Params: { id: string }; Body: UpdateUserInput }>("/users/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = updateUserSchema.parse(request.body);

    const [existing] = await db
      .select()
      .from(user)
      .where(and(eq(user.id, id), eq(user.workspaceId, session.workspaceId)));

    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "User not found", 404, traceId);

    // Safeguard: Ensure at least one active owner remains
    if (existing.role === "owner" && body.role && body.role !== "owner") {
      const activeOwners = await db
        .select({ id: user.id })
        .from(user)
        .where(and(eq(user.workspaceId, session.workspaceId), eq(user.role, "owner"), isNull(user.deletedAt)));
      if (activeOwners.length <= 1) {
        throw new AppError(ErrorCode.CONFLICT, "Cannot demote the only remaining workspace owner", 409, traceId);
      }
    }

    const updatePayload: Record<string, any> = { updatedAt: new Date() };
    if (body.name !== undefined) updatePayload["name"] = body.name;
    if (body.role !== undefined) updatePayload["role"] = body.role;
    if (body.status !== undefined) updatePayload["status"] = body.status;

    const [updated] = await db
      .update(user)
      .set(updatePayload)
      .where(eq(user.id, id))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.USER_UPDATED,
        resourceType: "user",
        resourceId: id,
        traceId,
        payload: { changes: body, previous: { role: existing.role, status: existing.status } },
      },
    });

    return reply.send({ user: updated, trace_id: traceId });
  });

  // DELETE /admin/users/:id — soft-delete/deactivate a user
  fastify.delete<{ Params: { id: string } }>("/users/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);

    const [existing] = await db
      .select()
      .from(user)
      .where(and(eq(user.id, id), eq(user.workspaceId, session.workspaceId)));

    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "User not found", 404, traceId);

    if (existing.id === session.userId) {
      throw new AppError(ErrorCode.CONFLICT, "Cannot delete your own account", 409, traceId);
    }

    await db
      .update(user)
      .set({
        deletedAt: new Date(),
        status: "deactivated",
        updatedAt: new Date(),
      })
      .where(eq(user.id, id));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.USER_DELETED,
        resourceType: "user",
        resourceId: id,
        traceId,
        payload: { email: existing.email },
      },
    });

    return reply.status(204).send();
  });

  // GET /admin/groups — list groups with member counts
  fastify.get("/groups", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const rows = await db
      .select()
      .from(group)
      .where(eq(group.workspaceId, session.workspaceId))
      .orderBy(asc(group.name));

    const members = await db.select().from(groupMember);
    const memberCountByGroup = new Map<string, number>();
    for (const m of members) memberCountByGroup.set(m.groupId, (memberCountByGroup.get(m.groupId) ?? 0) + 1);

    return reply.send({
      groups: rows.map((g) => ({
        id: g.id,
        name: g.name,
        source: g.source,
        member_count: memberCountByGroup.get(g.id) ?? 0,
        leader_user_id: g.leaderUserId ?? null,
        created_at: g.createdAt,
      })),
      trace_id: traceId,
    });
  });

  // POST /admin/groups — create an access group
  fastify.post<{ Body: CreateGroupInput }>("/groups", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = createGroupSchema.parse(request.body);

    const [row] = await db
      .insert(group)
      .values({
        workspaceId: session.workspaceId,
        name: body.name,
        source: body.source,
        leaderUserId: body.leaderUserId,
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.GROUP_CREATED,
        resourceType: "group",
        resourceId: row.id,
        traceId,
        payload: { name: body.name, source: body.source },
      },
    });

    return reply.status(201).send({
      group: {
        id: row.id,
        name: row.name,
        source: row.source,
        member_count: 0,
        leader_user_id: row.leaderUserId ?? null,
        created_at: row.createdAt,
      },
      trace_id: traceId,
    });
  });

  // PATCH /admin/groups/:id — rename or update group leader
  fastify.patch<{ Params: { id: string }; Body: UpdateGroupInput }>("/groups/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = updateGroupSchema.parse(request.body);

    const [existing] = await db
      .select()
      .from(group)
      .where(and(eq(group.id, id), eq(group.workspaceId, session.workspaceId)));

    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Group not found", 404, traceId);

    const updatePayload: Record<string, any> = { updatedAt: new Date() };
    if (body.name !== undefined) updatePayload["name"] = body.name;
    if (body.leaderUserId !== undefined) updatePayload["leaderUserId"] = body.leaderUserId;

    const [updated] = await db
      .update(group)
      .set(updatePayload)
      .where(eq(group.id, id))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.GROUP_UPDATED,
        resourceType: "group",
        resourceId: id,
        traceId,
        payload: { changes: body },
      },
    });

    return reply.send({ group: updated, trace_id: traceId });
  });

  // DELETE /admin/groups/:id — delete a local group
  fastify.delete<{ Params: { id: string } }>("/groups/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);

    const [existing] = await db
      .select()
      .from(group)
      .where(and(eq(group.id, id), eq(group.workspaceId, session.workspaceId)));

    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Group not found", 404, traceId);

    if (existing.source === "scim") {
      throw new AppError(ErrorCode.CONFLICT, "SCIM-synced groups must be managed by the identity provider", 409, traceId);
    }

    await db.delete(groupMember).where(eq(groupMember.groupId, id));
    await db.delete(group).where(eq(group.id, id));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.GROUP_DELETED,
        resourceType: "group",
        resourceId: id,
        traceId,
        payload: { name: existing.name },
      },
    });

    return reply.status(204).send();
  });

  // GET /admin/groups/:id/members — list users in a group
  fastify.get<{ Params: { id: string } }>("/groups/:id/members", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);

    const [existing] = await db
      .select()
      .from(group)
      .where(and(eq(group.id, id), eq(group.workspaceId, session.workspaceId)));

    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Group not found", 404, traceId);

    const memberships = await db
      .select()
      .from(groupMember)
      .where(eq(groupMember.groupId, id));

    const userIds = memberships.map((m) => m.userId);
    const users = userIds.length > 0
      ? await db
          .select({
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            status: user.status,
          })
          .from(user)
          .where(and(inArray(user.id, userIds), isNull(user.deletedAt)))
      : [];

    return reply.send({ members: users, trace_id: traceId });
  });

  // POST /admin/groups/:id/members — add a user to a group
  fastify.post<{ Params: { id: string }; Body: AddGroupMemberInput }>("/groups/:id/members", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = addGroupMemberSchema.parse(request.body);

    const [existingGroup] = await db
      .select()
      .from(group)
      .where(and(eq(group.id, id), eq(group.workspaceId, session.workspaceId)));

    if (!existingGroup) throw new AppError(ErrorCode.NOT_FOUND, "Group not found", 404, traceId);

    const [targetUser] = await db
      .select()
      .from(user)
      .where(and(eq(user.id, body.userId), eq(user.workspaceId, session.workspaceId), isNull(user.deletedAt)));

    if (!targetUser) throw new AppError(ErrorCode.NOT_FOUND, "User not found in workspace", 404, traceId);

    const [alreadyMember] = await db
      .select()
      .from(groupMember)
      .where(and(eq(groupMember.groupId, id), eq(groupMember.userId, body.userId)));

    if (!alreadyMember) {
      await db.insert(groupMember).values({
        groupId: id,
        userId: body.userId,
      });

      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.GROUP_MEMBER_ADDED,
          resourceType: "group",
          resourceId: id,
          traceId,
          payload: { user_id: body.userId, group_name: existingGroup.name },
        },
      });
    }

    return reply.status(201).send({ ok: true, group_id: id, user_id: body.userId, trace_id: traceId });
  });

  // DELETE /admin/groups/:id/members/:userId — remove a user from a group
  fastify.delete<{ Params: { id: string; userId: string } }>("/groups/:id/members/:userId", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);
    const userId = z.string().uuid().parse(request.params.userId);

    const [existingGroup] = await db
      .select()
      .from(group)
      .where(and(eq(group.id, id), eq(group.workspaceId, session.workspaceId)));

    if (!existingGroup) throw new AppError(ErrorCode.NOT_FOUND, "Group not found", 404, traceId);

    await db
      .delete(groupMember)
      .where(and(eq(groupMember.groupId, id), eq(groupMember.userId, userId)));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.GROUP_MEMBER_REMOVED,
        resourceType: "group",
        resourceId: id,
        traceId,
        payload: { user_id: userId, group_name: existingGroup.name },
      },
    });

    return reply.status(204).send();
  });

  // GET /admin/audit — audit trail with actor, action, resource, trace_id, from, to filters
  fastify.get<{ Querystring: AuditQueryInput }>("/audit", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const q = request.query;
    const limit = Math.min(Math.max(Number.parseInt(q.limit ?? "100", 10) || 100, 1), 500);
    const conditions = [eq(auditEvent.workspaceId, session.workspaceId)];
    if (q.actor) conditions.push(eq(auditEvent.actorId, q.actor));
    if (q.action) conditions.push(eq(auditEvent.action, q.action));
    if (q.resource) conditions.push(eq(auditEvent.resourceType, q.resource));
    if (q.trace_id) conditions.push(eq(auditEvent.traceId, q.trace_id));
    if (q.from) {
      const from = new Date(q.from);
      if (!Number.isNaN(from.getTime())) conditions.push(gte(auditEvent.createdAt, from));
    }
    if (q.to) {
      const to = new Date(q.to);
      if (!Number.isNaN(to.getTime())) conditions.push(lte(auditEvent.createdAt, to));
    }
    const rows = await db.select().from(auditEvent).where(and(...conditions)).orderBy(desc(auditEvent.createdAt)).limit(limit);
    return reply.send({ events: rows, trace_id: traceId });
  });

  // GET /admin/audit/:id — single audit row detail
  fastify.get<{ Params: { id: string } }>("/audit/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);
    const [row] = await db.select().from(auditEvent).where(and(
      eq(auditEvent.id, id),
      eq(auditEvent.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Audit event not found", 404, traceId);
    return reply.send({ event: row, trace_id: traceId });
  });

  // GET /admin/connectors — list connectors
  fastify.get("/connectors", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const rows = await db.select().from(workspaceConnector).where(eq(workspaceConnector.workspaceId, session.workspaceId));
    return reply.send({ connectors: rows, trace_id: traceId });
  });

  // POST /admin/connectors — register a connector for this workspace
  fastify.post("/connectors", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = z.object({
      name: z.string().trim().min(1).max(120),
      kind: z.enum(["API", "MCP"]).default("API"),
      enabled: z.boolean().default(true),
      authorised_users: z.string().max(2000).optional(),
    }).parse(request.body);
    const [existing] = await db.select().from(workspaceConnector).where(and(
      eq(workspaceConnector.workspaceId, session.workspaceId),
      sql`lower(${workspaceConnector.name}) = ${body.name.toLowerCase()}`,
    ));
    if (existing) throw new AppError(ErrorCode.CONFLICT, "Connector already registered", 409, traceId);
    const [row] = await db.insert(workspaceConnector).values({
      workspaceId: session.workspaceId,
      name: body.name,
      kind: body.kind,
      enabled: body.enabled,
      authorisedUsers: body.authorised_users,
    }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: "connector.created", resourceType: "connector", resourceId: row.id, traceId, payload: { name: row.name, kind: row.kind, enabled: row.enabled } } });
    return reply.status(201).send({ connector: row, trace_id: traceId });
  });

  // PATCH /admin/connectors/:id — enable/disable connector
  fastify.patch<{ Params: { id: string }; Body: UpdateConnectorInput }>("/connectors/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = updateConnectorSchema.parse(request.body);
    const [existing] = await db.select().from(workspaceConnector).where(and(eq(workspaceConnector.id, request.params.id), eq(workspaceConnector.workspaceId, session.workspaceId)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Connector not found", 404, traceId);
    const [updated] = await db.update(workspaceConnector).set({
      ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
      ...(body.health ? { health: body.health } : {}),
      updatedAt: new Date(),
    }).where(eq(workspaceConnector.id, request.params.id)).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.CONNECTOR_UPDATED, resourceType: "connector", resourceId: request.params.id, traceId, payload: body } });
    return reply.send({ connector: updated, trace_id: traceId });
  });

  // POST /admin/connectors/:id/sync — trigger DMS sync into a permitted matter
  fastify.post<{ Params: { id: string } }>("/connectors/:id/sync", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = z
      .object({
        matterId: z.string().uuid(),
        items: z
          .array(
            z.object({
              externalId: z.string().min(1),
              name: z.string().min(1).max(255),
              mime: z.string().optional(),
              content: z.string().min(1).max(200000),
            }),
          )
          .max(25)
          .optional(),
      })
      .parse(request.body ?? {});

    const [existing] = await db
      .select()
      .from(workspaceConnector)
      .where(and(eq(workspaceConnector.id, request.params.id), eq(workspaceConnector.workspaceId, session.workspaceId)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Connector not found", 404, traceId);
    if (!existing.enabled) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Enable the connector before syncing.", 409, traceId);
    }

    const [m] = await db
      .select()
      .from(matter)
      .where(and(eq(matter.id, body.matterId), eq(matter.workspaceId, session.workspaceId), isNull(matter.deletedAt)));
    if (!m) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);

    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "write",
      resource: { type: "matter", id: m.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);

    const result = await syncDmsConnectorToMatter({
      db,
      workspaceId: session.workspaceId,
      connectorId: existing.id,
      connectorName: existing.name,
      matterId: m.id,
      actorId: session.userId,
      traceId,
      overrideItems: body.items,
    });

    return reply.send({ ...result, trace_id: traceId });
  });

  // GET /admin/matters — list matters for admin overview
  fastify.get("/matters", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const rows = await db.select().from(matter).where(and(eq(matter.workspaceId, session.workspaceId), isNull(matter.deletedAt))).orderBy(asc(matter.createdAt));
    return reply.send({ matters: rows, trace_id: traceId });
  });

  // GET /admin/models — available models and task routing
  fastify.get("/models", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    await requireAdmin(request);
    const modelRows = await db
      .select()
      .from(model)
      .where(sql`${model.status} != 'killed'`)
      .orderBy(asc(model.name));
    const routingRows = await db.select().from(routingRule).orderBy(asc(routingRule.task));
    const models = modelRows.map((m) => ({
      id: m.id,
      name: m.name,
      tier: m.latencyClass === "fast" ? "Economy" : m.latencyClass === "standard" ? "Default" : "Premium",
      context: `${Math.round(m.context / 1000)}k`,
      cost: m.latencyClass === "fast" ? "Low" : "Medium",
      status: m.status === "ga" ? "Active" : m.status === "deprecated" ? "Retires soon" : m.status,
    }));
    const routing = routingRows.map((r) => ({
      task: r.task,
      model: Array.isArray(r.chain) && r.chain.length ? String((r.chain as string[])[0]) : "—",
      description: `Chain: ${(r.chain as string[] | null)?.join(" → ") || "none"}`,
    }));
    return reply.send({ models, routing, trace_id: traceId });
  });

  // GET /admin/overview — real workspace counts for Command Center
  fastify.get("/overview", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const ws = session.workspaceId;

    const [userCountRows, activeUserRows, connectorRows, matterCountRows, docCountRows, guidanceCountRows, libraryCountRows, pendingApprovalRows] = await Promise.all([
      db.select({ n: sql<number>`count(*)::int` }).from(user).where(eq(user.workspaceId, ws)),
      db.select({ n: sql<number>`count(*)::int` }).from(user).where(and(eq(user.workspaceId, ws), eq(user.status, "active"), isNull(user.deletedAt))),
      db.select({ id: workspaceConnector.id, enabled: workspaceConnector.enabled, health: workspaceConnector.health }).from(workspaceConnector).where(eq(workspaceConnector.workspaceId, ws)),
      db.select({ n: sql<number>`count(*)::int` }).from(matter).where(and(eq(matter.workspaceId, ws), isNull(matter.deletedAt))),
      db.select({ n: sql<number>`count(*)::int` }).from(document).where(and(eq(document.workspaceId, ws), isNull(document.deletedAt))),
      db.select({ n: sql<number>`count(*)::int` }).from(guidanceRule).where(eq(guidanceRule.workspaceId, ws)),
      db.select({ n: sql<number>`count(*)::int` }).from(libraryItem).where(eq(libraryItem.workspaceId, ws)),
      db.select({ n: sql<number>`count(*)::int` }).from(sharedSpaceApproval).where(and(eq(sharedSpaceApproval.workspaceId, ws), eq(sharedSpaceApproval.status, "pending"))),
    ]);

    const wsRow = await db.select().from(workspace).where(eq(workspace.id, ws)).limit(1);
    const connectorsEnabled = connectorRows.filter((c: { enabled: boolean }) => c.enabled).length;
    const connectorsDegraded = connectorRows.filter((c: { health: string }) => c.health !== "healthy").length;

    return reply.send({
      overview: {
        workspace_name: wsRow[0]?.name ?? "",
        region: wsRow[0]?.region ?? "",
        seats_total: userCountRows[0]?.n ?? 0,
        seats_active: activeUserRows[0]?.n ?? 0,
        connectors_total: connectorRows.length,
        connectors_enabled: connectorsEnabled,
        connectors_degraded: connectorsDegraded,
        matters: matterCountRows[0]?.n ?? 0,
        documents: docCountRows[0]?.n ?? 0,
        guidance_rules: guidanceCountRows[0]?.n ?? 0,
        library_items: libraryCountRows[0]?.n ?? 0,
        pending_approvals: pendingApprovalRows[0]?.n ?? 0,
      },
      trace_id: traceId,
    });
  });

  async function buildAnalyticsSnapshot(ws: string, hourlyRateUsd: number, minutesPerTask: number): Promise<AnalyticsSnapshot> {
    const [
      wsRow,
      wsUsers,
      wsGroups,
      wsGroupMembers,
      threadCountRows,
      msgCountRows,
      docCountRows,
      tableCountRows,
      runCountRows,
      citeCheckRows,
      factCountRows,
      memoryCountRows,
      actorEventRows,
    ] = await Promise.all([
      db.select({ name: workspace.name }).from(workspace).where(eq(workspace.id, ws)).limit(1),
      db
        .select({ id: user.id, name: user.name, email: user.email, status: user.status, deletedAt: user.deletedAt })
        .from(user)
        .where(eq(user.workspaceId, ws)),
      db.select({ id: group.id, name: group.name, source: group.source }).from(group).where(eq(group.workspaceId, ws)),
      db
        .select({ groupId: groupMember.groupId, userId: groupMember.userId })
        .from(groupMember)
        .innerJoin(group, eq(groupMember.groupId, group.id))
        .where(eq(group.workspaceId, ws)),
      db.select({ n: sql<number>`count(*)::int` }).from(thread).where(eq(thread.workspaceId, ws)),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(message)
        .innerJoin(thread, eq(message.threadId, thread.id))
        .where(and(eq(thread.workspaceId, ws), eq(message.role, "user"))),
      db.select({ n: sql<number>`count(*)::int` }).from(document).where(and(eq(document.workspaceId, ws), isNull(document.deletedAt))),
      db.select({ n: sql<number>`count(*)::int` }).from(reviewTable).where(eq(reviewTable.workspaceId, ws)),
      db.select({ n: sql<number>`count(*)::int` }).from(run).where(eq(run.workspaceId, ws)),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(auditEvent)
        .where(and(eq(auditEvent.workspaceId, ws), eq(auditEvent.action, "draft.cite_checked"))),
      db.select({ n: sql<number>`count(*)::int` }).from(matterFact).where(eq(matterFact.workspaceId, ws)),
      db.select({ n: sql<number>`count(*)::int` }).from(userMemory).where(eq(userMemory.workspaceId, ws)),
      db
        .select({
          actorId: auditEvent.actorId,
          n: sql<number>`count(*)::int`,
        })
        .from(auditEvent)
        .where(eq(auditEvent.workspaceId, ws))
        .groupBy(auditEvent.actorId),
    ]);

    const activeUsers = wsUsers.filter((u) => u.status === "active" && !u.deletedAt);
    const eventCountByUser = new Map<string, number>();
    for (const row of actorEventRows) {
      if (row.actorId) eventCountByUser.set(row.actorId, row.n);
    }

    const powerUsers = activeUsers
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        eventCount: eventCountByUser.get(u.id) ?? 0,
      }))
      .filter((u) => u.eventCount > 0)
      .sort((a, b) => b.eventCount - a.eventCount);

    const underusedUsers = activeUsers
      .filter((u) => (eventCountByUser.get(u.id) ?? 0) === 0)
      .map((u) => ({ id: u.id, name: u.name, email: u.email }));

    const membersByGroup = new Map<string, string[]>();
    for (const gm of wsGroupMembers) {
      const list = membersByGroup.get(gm.groupId) ?? [];
      list.push(gm.userId);
      membersByGroup.set(gm.groupId, list);
    }

    const groupAdoption = wsGroups.map((g) => {
      const members = membersByGroup.get(g.id) ?? [];
      const eventCount = members.reduce((sum, uid) => sum + (eventCountByUser.get(uid) ?? 0), 0);
      return {
        id: g.id,
        name: g.name,
        source: g.source,
        memberCount: members.length,
        eventCount,
      };
    });

    const features: AnalyticsSnapshot["features"] = {
      assistantMessages: msgCountRows[0]?.n ?? 0,
      threads: threadCountRows[0]?.n ?? 0,
      documents: docCountRows[0]?.n ?? 0,
      reviewTables: tableCountRows[0]?.n ?? 0,
      agentAndWorkflowRuns: runCountRows[0]?.n ?? 0,
      citeChecks: citeCheckRows[0]?.n ?? 0,
      factGraphNodes: factCountRows[0]?.n ?? 0,
      memories: memoryCountRows[0]?.n ?? 0,
    };

    const seatsActive = activeUsers.length;
    const adoptionRatePct = seatsActive > 0 ? Math.round((powerUsers.length / seatsActive) * 100) : 0;

    return {
      workspaceName: wsRow[0]?.name ?? "Workspace",
      seatsTotal: wsUsers.length,
      seatsActive,
      adoptionRatePct,
      features,
      powerUsers,
      underusedUsers,
      groupAdoption,
      roi: computeRoi(features, hourlyRateUsd, minutesPerTask),
    };
  }

  fastify.get("/analytics", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const query = z
      .object({
        hourlyRateUsd: z.coerce.number().min(50).max(2500).optional().default(450),
        minutesPerTask: z.coerce.number().min(1).max(240).optional().default(18),
      })
      .parse(request.query ?? {});

    const analytics = await buildAnalyticsSnapshot(
      session.workspaceId,
      query.hourlyRateUsd,
      query.minutesPerTask,
    );

    return reply.send({ analytics, trace_id: traceId });
  });

  fastify.post("/analytics/query", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = z
      .object({
        question: z.string().trim().min(1).max(500),
        hourlyRateUsd: z.number().min(50).max(2500).optional().default(450),
        minutesPerTask: z.number().min(1).max(240).optional().default(18),
      })
      .parse(request.body ?? {});

    const analytics = await buildAnalyticsSnapshot(
      session.workspaceId,
      body.hourlyRateUsd,
      body.minutesPerTask,
    );
    const answer = answerAnalyticsQuestion(body.question, analytics);

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "admin.analytics_queried",
        resourceType: "workspace",
        resourceId: session.workspaceId,
        traceId,
        payload: { question: body.question },
      },
    });

    return reply.send({ answer, analytics, trace_id: traceId });
  });

  logger.info("admin routes registered");
};
