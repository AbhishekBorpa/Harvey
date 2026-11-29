import { FastifyPluginAsync, FastifyRequest } from "fastify";
import crypto from "node:crypto";
import { and, asc, eq, isNull, desc, gte, lte, sql, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  user, group, groupMember, matter, auditEvent, workspaceConnector,
  workspace, document, guidanceRule, libraryItem, model, routingRule,
  sharedSpaceApproval, thread, message, reviewTable, run, matterFact, userMemory,
  workspaceSpendCap,
  promptTemplate,
  samlProvider,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { getConfiguredProviderMap, TASK_ROUTING_TABLE } from "@harvey/models";
import { getWorkspaceSpendSummary } from "@harvey/runner";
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
    const routing = routingRows.length > 0
      ? routingRows.map((r) => ({
          task: r.task,
          model: Array.isArray(r.chain) && r.chain.length ? String((r.chain as string[])[0]) : "—",
          description: `Chain: ${(r.chain as string[] | null)?.join(" → ") || "none"}`,
        }))
      : Object.entries(TASK_ROUTING_TABLE).map(([task, chain]) => ({
          task,
          model: chain[0] ? `${chain[0].provider}:${chain[0].model}` : "—",
          description: `Chain: ${chain.map((c) => `${c.provider}:${c.model}`).join(" → ")}`,
        }));
    const configuredProviders = Object.keys(getConfiguredProviderMap());
    return reply.send({ models, routing, configured_providers: configuredProviders, trace_id: traceId });
  });

  // GET /admin/costs — workspace AI spend & cap status
  fastify.get("/costs", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const summary = await getWorkspaceSpendSummary(db, session.workspaceId);
    return reply.send({
      daily_spend_usd: summary.dailySpendUsd,
      monthly_spend_usd: summary.monthlySpendUsd,
      caps: summary.caps.map((c) => ({
        id: c.id,
        period: c.period,
        limit_usd: c.limitUsd,
        action: c.action,
        enabled: c.enabled,
      })),
      trace_id: traceId,
    });
  });

  // PUT /admin/spend-caps — configure daily/monthly AI spend cap
  fastify.put("/spend-caps", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = z.object({
      period: z.enum(["daily", "monthly"]),
      limit_usd: z.number().positive().max(1_000_000),
      action: z.enum(["warn", "stop"]).default("warn"),
      enabled: z.boolean().default(true),
    }).parse(request.body);

    const [existing] = await db
      .select()
      .from(workspaceSpendCap)
      .where(and(eq(workspaceSpendCap.workspaceId, session.workspaceId), eq(workspaceSpendCap.period, body.period)));

    const now = new Date();
    let row;
    if (existing) {
      [row] = await db
        .update(workspaceSpendCap)
        .set({
          limitUsd: String(body.limit_usd),
          action: body.action,
          enabled: body.enabled,
          updatedAt: now,
        })
        .where(eq(workspaceSpendCap.id, existing.id))
        .returning();
    } else {
      [row] = await db
        .insert(workspaceSpendCap)
        .values({
          workspaceId: session.workspaceId,
          period: body.period,
          limitUsd: String(body.limit_usd),
          action: body.action,
          enabled: body.enabled,
        })
        .returning();
    }

    return reply.send({
      cap: {
        id: row.id,
        period: row.period,
        limit_usd: Number(row.limitUsd),
        action: row.action,
        enabled: row.enabled,
      },
      trace_id: traceId,
    });
  });

  // GET /admin/prompts — list versioned prompt templates
  fastify.get("/prompts", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const rows = await db
      .select()
      .from(promptTemplate)
      .where(eq(promptTemplate.workspaceId, session.workspaceId))
      .orderBy(asc(promptTemplate.slug), desc(promptTemplate.version));
    return reply.send({ prompts: rows, trace_id: traceId });
  });

  // POST /admin/prompts — create a new version of a prompt template
  fastify.post("/prompts", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = z.object({
      slug: z.string().min(1).max(100).regex(/^[a-z0-9._-]+$/),
      system_prompt: z.string().min(1).max(20_000),
      user_template: z.string().max(20_000).optional(),
      activate: z.boolean().default(true),
    }).parse(request.body);

    const existing = await db
      .select({ version: promptTemplate.version })
      .from(promptTemplate)
      .where(and(eq(promptTemplate.workspaceId, session.workspaceId), eq(promptTemplate.slug, body.slug)))
      .orderBy(desc(promptTemplate.version))
      .limit(1);

    const nextVersion = (existing[0]?.version ?? 0) + 1;
    if (body.activate) {
      await db
        .update(promptTemplate)
        .set({ active: false, updatedAt: new Date() })
        .where(and(eq(promptTemplate.workspaceId, session.workspaceId), eq(promptTemplate.slug, body.slug)));
    }

    const [created] = await db
      .insert(promptTemplate)
      .values({
        workspaceId: session.workspaceId,
        slug: body.slug,
        version: nextVersion,
        systemPrompt: body.system_prompt,
        userTemplate: body.user_template ?? "",
        active: body.activate,
        createdBy: session.userId,
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: body.activate ? AuditAction.PROMPT_ACTIVATED : AuditAction.PROMPT_CREATED,
        resourceType: "prompt_template",
        resourceId: created.id,
        traceId,
        payload: { slug: created.slug, version: created.version, active: created.active },
      },
    });

    return reply.status(201).send({ prompt: created, trace_id: traceId });
  });

  // POST /admin/prompts/:slug/rollback — activate a specific prior prompt version
  fastify.post<{ Params: { slug: string } }>("/prompts/:slug/rollback", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const { version } = z.object({ version: z.number().int().positive() }).parse(request.body);

    const [target] = await db
      .select()
      .from(promptTemplate)
      .where(
        and(
          eq(promptTemplate.workspaceId, session.workspaceId),
          eq(promptTemplate.slug, request.params.slug),
          eq(promptTemplate.version, version),
        ),
      );
    if (!target) {
      throw new AppError(ErrorCode.NOT_FOUND, "Prompt version not found", 404, traceId);
    }

    await db
      .update(promptTemplate)
      .set({ active: false, updatedAt: new Date() })
      .where(and(eq(promptTemplate.workspaceId, session.workspaceId), eq(promptTemplate.slug, request.params.slug)));

    const [activated] = await db
      .update(promptTemplate)
      .set({ active: true, updatedAt: new Date() })
      .where(eq(promptTemplate.id, target.id))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.PROMPT_ROLLED_BACK,
        resourceType: "prompt_template",
        resourceId: activated.id,
        traceId,
        payload: { slug: activated.slug, version: activated.version },
      },
    });

    return reply.send({ prompt: activated, trace_id: traceId });
  });

  // PUT /admin/saml — configure workspace SAML 2.0 IdP
  fastify.put("/saml", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = z.object({
      entity_id: z.string().min(1),
      sso_url: z.string().url(),
      certificate_pem: z.string().min(20),
      enabled: z.boolean().default(true),
      attribute_mapping: z.record(z.string()).optional(),
    }).parse(request.body);

    const [existing] = await db
      .select()
      .from(samlProvider)
      .where(eq(samlProvider.workspaceId, session.workspaceId));

    const now = new Date();
    let row;
    if (existing) {
      [row] = await db
        .update(samlProvider)
        .set({
          entityId: body.entity_id,
          ssoUrl: body.sso_url,
          certificatePem: body.certificate_pem,
          enabled: body.enabled,
          attributeMapping: body.attribute_mapping ?? existing.attributeMapping,
          updatedAt: now,
        })
        .where(eq(samlProvider.id, existing.id))
        .returning();
    } else {
      [row] = await db
        .insert(samlProvider)
        .values({
          workspaceId: session.workspaceId,
          entityId: body.entity_id,
          ssoUrl: body.sso_url,
          certificatePem: body.certificate_pem,
          enabled: body.enabled,
          attributeMapping: body.attribute_mapping ?? {},
        })
        .returning();
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.ADMIN_SAML_UPDATED,
        resourceType: "saml_provider",
        resourceId: row.id,
        traceId,
        payload: { entity_id: row.entityId, enabled: row.enabled },
      },
    });

    return reply.send({ saml: row, trace_id: traceId });
  });

  // GET /admin/audit/export — tamper-evident audit export (json | csv | ndjson)
  fastify.get("/audit/export", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const q = z.object({
      format: z.enum(["json", "csv", "ndjson"]).default("json"),
      limit: z.coerce.number().int().min(1).max(5000).default(1000),
    }).parse(request.query);

    const rows = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.workspaceId, session.workspaceId))
      .orderBy(desc(auditEvent.createdAt))
      .limit(q.limit);

    let body: string;
    let contentType = "application/json; charset=utf-8";
    if (q.format === "ndjson") {
      body = rows.map((r) => JSON.stringify(r)).join("\n");
      contentType = "application/x-ndjson; charset=utf-8";
    } else if (q.format === "csv") {
      const header = "id,workspace_id,actor_id,action,resource_type,resource_id,trace_id,created_at";
      const lines = rows.map((r) =>
        [r.id, r.workspaceId, r.actorId ?? "", r.action, r.resourceType, r.resourceId ?? "", r.traceId ?? "", r.createdAt.toISOString()]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(","),
      );
      body = [header, ...lines].join("\n");
      contentType = "text/csv; charset=utf-8";
    } else {
      body = JSON.stringify({ events: rows, count: rows.length, trace_id: traceId });
    }

    const digest = crypto.createHash("sha256").update(body, "utf8").digest("hex");
    return reply
      .header("Content-Type", contentType)
      .header("X-Audit-Digest", `sha256=${digest}`)
      .send(body);
  });

  // POST /admin/audit/siem — push HMAC-signed audit batch to SIEM webhook
  fastify.post("/audit/siem", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = z.object({
      webhook_url: z.string().url().optional(),
      limit: z.number().int().min(1).max(1000).default(100),
    }).parse(request.body ?? {});

    const targetUrl = body.webhook_url ?? process.env["SIEM_WEBHOOK_URL"]?.trim();
    const secret = process.env["SIEM_WEBHOOK_SECRET"]?.trim();
    if (!targetUrl || !secret) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        "SIEM integration requires SIEM_WEBHOOK_URL and SIEM_WEBHOOK_SECRET",
        422,
        traceId,
      );
    }

    const rows = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.workspaceId, session.workspaceId))
      .orderBy(desc(auditEvent.createdAt))
      .limit(body.limit);

    const payload = JSON.stringify({ workspace_id: session.workspaceId, events: rows, trace_id: traceId });
    const sig = crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");

    const res = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Harvey-Signature": `sha256=${sig}`,
      },
      body: payload,
    });
    if (!res.ok) {
      throw new AppError(ErrorCode.INTERNAL_ERROR, `SIEM endpoint returned HTTP ${res.status}`, 502, traceId);
    }

    return reply.send({ delivered: rows.length, status: res.status, trace_id: traceId });
  });

  // GET /admin/analytics/summary — workspace adoption & AI cost summary
  fastify.get("/analytics/summary", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const ws = session.workspaceId;

    const [usersRow, threadsRow, runsRow, costRow] = await Promise.all([
      db.select({ n: sql<number>`count(*)::int` }).from(user).where(and(eq(user.workspaceId, ws), eq(user.status, "active"), isNull(user.deletedAt))),
      db.select({ n: sql<number>`count(*)::int` }).from(thread).where(eq(thread.workspaceId, ws)),
      db.select({ n: sql<number>`count(*)::int` }).from(run).where(eq(run.workspaceId, ws)),
      db.select({ total: sql<number>`coalesce(sum(${run.cost}), 0)::float` }).from(run).where(eq(run.workspaceId, ws)),
    ]);

    return reply.send({
      active_users: usersRow[0]?.n ?? 0,
      total_threads: threadsRow[0]?.n ?? 0,
      total_runs: runsRow[0]?.n ?? 0,
      total_ai_cost_usd: Number((costRow[0]?.total ?? 0).toFixed(6)),
      trace_id: traceId,
    });
  });

  // GET /admin/queues/health — runtime pool, queue depth, and cache health
  fastify.get("/queues/health", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    await requireAdmin(request);
    return reply.send({
      status: "ok",
      db_pool_max: Number(process.env["DB_POOL_MAX"] ?? "20"),
      max_queue_depth: Number(process.env["MAX_QUEUE_DEPTH"] ?? "1000"),
      trace_id: traceId,
    });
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
