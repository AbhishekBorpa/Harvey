import { FastifyPluginAsync, FastifyRequest } from "fastify";
import crypto from "node:crypto";
import { and, count, eq, isNull } from "drizzle-orm";
import {
  approval,
  document,
  run,
  user,
  workspaceConnector,
  thread,
  incident,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";

export interface WorkspaceOwnerRoutesOptions {
  db: DbClient;
}

export const workspaceOwnerRoutes: FastifyPluginAsync<WorkspaceOwnerRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;
  void db;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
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

  logger.info("workspace-owner routes registered");
};