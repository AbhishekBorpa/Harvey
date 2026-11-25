import { FastifyPluginAsync, FastifyRequest } from "fastify";
import crypto from "node:crypto";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import {
  approval,
  document,
  run,
  user,
  workspace,
  workspaceConfig,
  workspaceConnector,
  thread,
  incident,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import {
  updateWorkspaceSettingsSchema,
  decideApprovalSchema,
} from "./workspace-owner.schemas";

export interface WorkspaceOwnerRoutesOptions {
  db: DbClient;
}

const DEFAULT_BILLING = {
  plan: "Firm",
  status: "Active",
  seats: "50",
  rate: "₹4,200 / seat / month",
  nextInvoice: "14 Mar 2027 · ₹25.2L",
  payment: "Invoice · 30 days",
};

const DEFAULT_SECURITY = {
  mfa: "40 / 42",
  sso: "Entra ID · enforced",
  breakGlass: "owner only",
  inferenceRegion: "EU only",
};

const DEFAULT_DATA_RETENTION = {
  auditRetention: "7 years",
  docRetention: "7 years",
  litigationHold: "10 years",
  exportFormat: "signed JSONL",
};

export const workspaceOwnerRoutes: FastifyPluginAsync<WorkspaceOwnerRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;
  void db;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  function requireOwner(request: FastifyRequest) {
    const session = requireSession(request);
    if (session.role !== "owner") {
      throw new AppError(ErrorCode.FORBIDDEN, "Owner access required", 403, request.id);
    }
    return session;
  }

  fastify.get("/usage", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const [[documentCount], [threadCount], [runCount], [activeUserCount]] = await Promise.all([
      db.select({ value: count() }).from(document).where(and(eq(document.workspaceId, session.workspaceId), isNull(document.deletedAt))),
      db.select({ value: count() }).from(thread).where(eq(thread.workspaceId, session.workspaceId)),
      db.select({ value: count() }).from(run).where(eq(run.workspaceId, session.workspaceId)),
      db.select({ value: count() }).from(user).where(and(eq(user.workspaceId, session.workspaceId), isNull(user.deletedAt), eq(user.status, "active"))),
    ]);
    const seatLimit = 50;
    return reply.send({
      seats: { used: activeUserCount.value, total: seatLimit, pending: 0 },
      spend: { used: 0, cap: 0, daysLeft: 0 },
      activeUsers: activeUserCount.value,
      renewal: null,
      quarter: { documents: documentCount.value, questions: threadCount.value, agentRuns: runCount.value, costPerUser: 0 },
      trace_id: traceId,
    });
  });

  fastify.get("/approvals", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(approval).innerJoin(run, eq(approval.runId, run.id)).where(and(
      eq(run.workspaceId, session.workspaceId),
      eq(approval.status, "pending"),
    ));
    const items = rows.map(({ approval: gate, run: runRow }) => ({
      id: gate.id,
      title: String(gate.action),
      detail: JSON.stringify(gate.payload),
      who: `Run ${runRow.id} · awaiting approval`,
    }));
    return reply.send({ items, trace_id: traceId });
  });

  fastify.get("/security", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireSession(request);
    return reply.send({
      mfa: { enrolled: 40, total: 42 },
      sso: "Entra ID · enforced",
      breakGlass: "owner only",
      inferenceRegion: "EU only",
      trace_id: traceId,
    });
  });

  fastify.get("/data-retention", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireSession(request);
    return reply.send({
      auditRetention: "7 years",
      docRetention: "7 years",
      litigationHold: "10 years",
      exportFormat: "signed JSONL",
      trace_id: traceId,
    });
  });

  fastify.get("/integrations", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(workspaceConnector).where(eq(workspaceConnector.workspaceId, session.workspaceId));
    return reply.send({
      items: rows.map((row) => ({
        name: row.name,
        kind: row.kind,
        status: row.health ?? (row.enabled ? "Healthy" : "Disabled"),
      })),
      trace_id: traceId,
    });
  });

  fastify.get("/notices", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireSession(request);
    const rows = await db.select().from(incident).where(isNull(incident.resolvedAt));
    return reply.send({
      items: rows.map((row) => ({
        title: row.title,
        body: row.banner ?? `${row.severity} incident`,
        posted: row.createdAt.toISOString(),
        tone: row.severity === "critical" ? "warn" : "info",
      })),
      trace_id: traceId,
    });
  });

  fastify.get("/access", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(user).where(and(
      eq(user.workspaceId, session.workspaceId),
      isNull(user.deletedAt),
    ));
    return reply.send({
      admins: rows.filter((row) => row.role === "owner" || row.role === "admin").map((row) => ({
        name: row.name,
        role: row.role === "owner" ? "Workspace owner" : "Firm admin",
        lastActive: row.updatedAt.toISOString(),
        mfa: "Not reported",
      })),
      trace_id: traceId,
    });
  });

  fastify.get("/billing", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireSession(request);
    return reply.send({
      plan: "Firm",
      status: "Active",
      seats: 50,
      rate: "₹4,200 / seat / month",
      nextInvoice: "14 Mar 2027 · ₹25.2L",
      payment: "Invoice · 30 days",
      trace_id: traceId,
    });
  });

  fastify.get("/settings", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireOwner(request);
    const [ws] = await db.select().from(workspace).where(eq(workspace.id, session.workspaceId)).limit(1);
    if (!ws) throw new AppError(ErrorCode.NOT_FOUND, "Workspace not found", 404, traceId);
    const [cfg] = await db.select().from(workspaceConfig).where(eq(workspaceConfig.workspaceId, ws.id)).limit(1);
    return reply.send({
      name: ws.name,
      region: ws.region,
      workspaceId: ws.id,
      defaults: {
        answerLanguage: "English",
        citationStyle: "Document · version · page",
        auditRetention: "7 years",
        documentRetention: "7 years",
      },
      billing: { ...DEFAULT_BILLING, ...(cfg?.billing ?? {}) },
      security: { ...DEFAULT_SECURITY, ...(cfg?.security ?? {}) },
      dataRetention: { ...DEFAULT_DATA_RETENTION, ...(cfg?.dataRetention ?? {}) },
      trace_id: traceId,
    });
  });

  fastify.patch("/settings", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireOwner(request);
    const body = updateWorkspaceSettingsSchema.parse(request.body);
    const [updated] = await db.update(workspace)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(workspace.id, session.workspaceId))
      .returning();
    if (body.billing || body.security || body.dataRetention) {
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (body.billing) patch["billing"] = sql`${workspaceConfig.billing} || ${JSON.stringify(body.billing)}::jsonb`;
      if (body.security) patch["security"] = sql`${workspaceConfig.security} || ${JSON.stringify(body.security)}::jsonb`;
      if (body.dataRetention) patch["dataRetention"] = sql`${workspaceConfig.dataRetention} || ${JSON.stringify(body.dataRetention)}::jsonb`;
      await db.insert(workspaceConfig).values({
        workspaceId: session.workspaceId,
        billing: body.billing ?? {},
        security: body.security ?? {},
        dataRetention: body.dataRetention ?? {},
      }).onConflictDoUpdate({ target: workspaceConfig.workspaceId, set: patch });
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.WORKSPACE_UPDATED,
        resourceType: "workspace",
        resourceId: updated.id,
        traceId,
        payload: { changes: body },
      },
    });
    const [savedConfig] = await db.select().from(workspaceConfig).where(eq(workspaceConfig.workspaceId, session.workspaceId)).limit(1);
    return reply.send({
      name: updated.name,
      region: updated.region,
      billing: { ...DEFAULT_BILLING, ...(savedConfig?.billing ?? {}) },
      security: { ...DEFAULT_SECURITY, ...(savedConfig?.security ?? {}) },
      dataRetention: { ...DEFAULT_DATA_RETENTION, ...(savedConfig?.dataRetention ?? {}) },
      trace_id: traceId,
    });
  });

  fastify.post<{ Params: { id: string } }>("/approvals/:id/decide", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireOwner(request);
    const body = decideApprovalSchema.parse(request.body);
    const [row] = await db.select().from(approval).innerJoin(run, eq(approval.runId, run.id))
      .where(and(eq(approval.id, request.params.id), eq(run.workspaceId, session.workspaceId)));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Approval not found", 404, traceId);
    if (row.approval.status !== "pending") {
      throw new AppError(ErrorCode.CONFLICT, "Approval already decided", 409, traceId);
    }
    await db.update(approval).set({
      status: body.decision,
      decidedBy: session.userId,
      decidedAt: new Date(),
    }).where(eq(approval.id, row.approval.id));
    await db.update(run).set({
      status: body.decision === "approved" ? "queued" : "rejected",
    }).where(eq(run.id, row.run.id));
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: body.decision === "approved" ? AuditAction.TOOL_APPROVED : AuditAction.TOOL_REJECTED,
        resourceType: "approval",
        resourceId: row.approval.id,
        traceId,
        payload: { run_id: row.run.id, decision: body.decision },
      },
    });
    return reply.send({ id: row.approval.id, status: body.decision, trace_id: traceId });
  });

  logger.info("workspace-owner routes registered");
};