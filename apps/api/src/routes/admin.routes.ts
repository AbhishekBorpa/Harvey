import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import crypto from "node:crypto";
import { and, asc, eq, isNull, desc, gte, lte } from "drizzle-orm";
import { user, group, groupMember, matter, auditEvent, workspaceConnector } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";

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

  // GET /admin/users
  fastify.get("/users", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const rows = await db.select().from(user).where(eq(user.workspaceId, session.workspaceId));
    return reply.send({ users: rows.map((u) => ({ id: u.id, email: u.email, name: u.name, status: u.status, idp_subject: u.idpSubject, created_at: u.createdAt })), trace_id: traceId });
  });

  // POST /admin/users/invite (stub)
  fastify.post("/users/invite", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = z.object({ email: z.string().email(), name: z.string().min(1).optional(), role: z.string().optional() }).parse(request.body);
    const [row] = await db.insert(user).values({
      workspaceId: session.workspaceId,
      email: body.email,
      name: body.name ?? body.email.split("@")[0],
      status: "invited",
      idpSubject: `stub|${body.email}`,
    }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.USER_INVITED, resourceType: "user", resourceId: row.id, traceId, payload: { email: body.email } } });
    return reply.status(201).send({ user: row, trace_id: traceId });
  });

  // GET /admin/groups
  fastify.get("/groups", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const rows = await db.select().from(group).where(eq(group.workspaceId, session.workspaceId));
    const members = await db.select().from(groupMember);
    const memberCountByGroup = new Map<string, number>();
    for (const m of members) memberCountByGroup.set(m.groupId, (memberCountByGroup.get(m.groupId) ?? 0) + 1);
    return reply.send({ groups: rows.map((g) => ({ id: g.id, name: g.name, source: g.source, member_count: memberCountByGroup.get(g.id) ?? 0, leader_user_id: g.leaderUserId ?? null, created_at: g.createdAt })), trace_id: traceId });
  });

  // GET /admin/audit (filters: actor, action, resource, from, to)
  fastify.get<{ Querystring: { actor?: string; action?: string; resource?: string; from?: string; to?: string; limit?: string } }>("/audit", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const q = request.query;
    const limit = Math.min(Math.max(Number.parseInt(q.limit ?? "100", 10) || 100, 1), 500);
    const conditions = [eq(auditEvent.workspaceId, session.workspaceId)];
    if (q.actor) conditions.push(eq(auditEvent.actorId, q.actor));
    if (q.action) conditions.push(eq(auditEvent.action, q.action));
    if (q.resource) conditions.push(eq(auditEvent.resourceType, q.resource));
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

  // GET /admin/connectors (firm-level)
  fastify.get("/connectors", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const rows = await db.select().from(workspaceConnector).where(eq(workspaceConnector.workspaceId, session.workspaceId));
    return reply.send({ connectors: rows, trace_id: traceId });
  });

  // PATCH /admin/connectors/:id
  fastify.patch<{ Params: { id: string } }>("/connectors/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = z.object({ enabled: z.boolean().optional(), health: z.string().optional() }).parse(request.body);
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

  // GET /admin/matters (alias to matters but under admin)
  fastify.get("/matters", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const rows = await db.select().from(matter).where(and(eq(matter.workspaceId, session.workspaceId), isNull(matter.deletedAt))).orderBy(asc(matter.createdAt));
    return reply.send({ matters: rows, trace_id: traceId });
  });

  // GET /admin/models (firm-level available models + routing)
  fastify.get("/models", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    await requireAdmin(request);
    const models = [
      { name: "Harvey Balanced", tier: "Default", context: "200k", cost: "Medium", status: "Active" },
      { name: "Harvey Deep reasoning", tier: "Premium", context: "200k", cost: "High", status: "Active" },
      { name: "Harvey Fast", tier: "Economy", context: "128k", cost: "Low", status: "Active" },
      { name: "Harvey Legacy", tier: "—", context: "128k", cost: "Medium", status: "Retires in 30 days" },
    ];
    const routing = [
      { task: "Answering questions", model: "Balanced", description: "Balance of quality and latency" },
      { task: "Drafting", model: "Deep reasoning", description: "Long context, higher cost" },
      { task: "Extraction (review tables)", model: "Fast", description: "Fast, cheap, high volume" },
      { task: "Citation verification", model: "Fast", description: "Runs on every answer" },
      { task: "Summarisation", model: "Balanced", description: "Documents and threads" },
    ];
    return reply.send({ models, routing, trace_id: traceId });
  });

  logger.info("admin routes registered");
};