import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, eq } from "drizzle-orm";
import { agent, run, approval } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import crypto from "node:crypto";
import { Queue } from "bullmq";
import IORedis from "ioredis";

const redis = new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
const agentRunQueue = new Queue("run-agent", { connection: redis });

export interface AgentsRoutesOptions { db: DbClient; }

export const agentsRoutes: FastifyPluginAsync<AgentsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;
  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(agent).where(eq(agent.workspaceId, session.workspaceId)).orderBy(asc(agent.createdAt));
    return reply.send({ agents: rows, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [row] = await db.select().from(agent).where(and(
      eq(agent.id, id),
      eq(agent.workspaceId, session.workspaceId),
    ));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Agent not found", 404, traceId);
    const runs = await db.select().from(run).where(and(
      eq(run.workspaceId, session.workspaceId),
      eq(run.refId, id),
    ));
    return reply.send({ agent: row, runs, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = z.object({ name: z.string().min(1), instructions: z.string().optional(), config: z.record(z.any()).optional() }).parse(request.body);
    const [row] = await db.insert(agent).values({ workspaceId: session.workspaceId, name: body.name, instructions: body.instructions ?? "", config: body.config ?? {}, ownerId: session.userId, status: "draft" }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.AGENT_CREATED, resourceType: "agent", resourceId: row.id, traceId } });
    return reply.status(201).send({ agent: row, trace_id: traceId });
  });

  // POST /agents/:id/runs
  fastify.post<{ Params: { id: string } }>("/:id/runs", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [ag] = await db.select().from(agent).where(and(
      eq(agent.id, id),
      eq(agent.workspaceId, session.workspaceId),
    ));
    if (!ag) throw new AppError(ErrorCode.NOT_FOUND, "Agent not found", 404, traceId);
    const [r] = await db.insert(run).values({ workspaceId: session.workspaceId, kind: "agent", refId: id, status: "awaiting_approval" }).returning();
    const [gate] = await db.insert(approval).values({
      runId: r.id,
      action: "execute_agent",
      payload: { agent_id: id, name: ag.name },
      status: "pending",
    }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.JOB_ENQUEUED, resourceType: "approval", resourceId: gate.id, traceId, payload: { run_id: r.id, status: "awaiting_approval" } } });
    return reply.status(202).send({ run: r, approval: gate, trace_id: traceId });
  });

  fastify.post<{ Params: { id: string } }>("/runs/:id/approve", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [r] = await db.select().from(run).where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));
    if (!r) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);
    const [gate] = await db.select().from(approval).where(and(eq(approval.runId, r.id), eq(approval.status, "pending")));
    if (!gate) throw new AppError(ErrorCode.CONFLICT, "Run is not awaiting approval", 409, traceId);
    await db.update(approval).set({ status: "approved", decidedBy: session.userId, decidedAt: new Date() }).where(eq(approval.id, gate.id));
    await db.update(run).set({ status: "pending" }).where(eq(run.id, r.id));
    await agentRunQueue.add("run", { runId: r.id }, { jobId: r.id });
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.TOOL_APPROVED, resourceType: "run", resourceId: r.id, traceId, payload: { approval_id: gate.id } } });
    return reply.send({ run: { ...r, status: "pending" }, trace_id: traceId });
  });
};