import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import crypto from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { workflow, run, approval } from "@harvey/db";
import { Queue } from "bullmq";
import IORedis from "ioredis";

const redis = new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
const runQueue = new Queue("run-workflow", { connection: redis });
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";

export interface WorkflowsRoutesOptions { db: DbClient; }

export const workflowsRoutes: FastifyPluginAsync<WorkflowsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;
  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(workflow).where(eq(workflow.workspaceId, session.workspaceId)).orderBy(asc(workflow.createdAt));
    return reply.send({ workflows: rows, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = z.object({ name: z.string().min(1), definition: z.record(z.any()).optional() }).parse(request.body);
    const [row] = await db.insert(workflow).values({ workspaceId: session.workspaceId, name: body.name, definition: body.definition ?? {} }).returning();
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.WORKFLOW_CREATED, resourceType: "workflow", resourceId: row.id, traceId } });
    return reply.status(201).send({ workflow: row, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [row] = await db.select().from(workflow).where(and(eq(workflow.id, id), eq(workflow.workspaceId, session.workspaceId)));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Workflow not found", 404, traceId);
    const runs = await db.select().from(run).where(eq(run.workspaceId, session.workspaceId));
    return reply.send({ workflow: row, runs: runs.filter((r) => (r as any).refId === id), trace_id: traceId });
  });

  fastify.post<{ Params: { id: string } }>("/:id/runs", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [wf] = await db.select().from(workflow).where(and(
      eq(workflow.id, id),
      eq(workflow.workspaceId, session.workspaceId),
    ));
    if (!wf) throw new AppError(ErrorCode.NOT_FOUND, "Workflow not found", 404, traceId);
    const [r] = await db.insert(run).values({ workspaceId: session.workspaceId, kind: "workflow", refId: id, status: "awaiting_approval" }).returning();
    const [gate] = await db.insert(approval).values({
      runId: r.id,
      action: "execute_workflow",
      payload: { workflow_id: id, name: wf.name },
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
    await runQueue.add("run", { runId: r.id }, { jobId: r.id });
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.TOOL_APPROVED, resourceType: "run", resourceId: r.id, traceId, payload: { approval_id: gate.id } } });
    return reply.send({ run: { ...r, status: "pending" }, trace_id: traceId });
  });

  // GET /runs (all runs in workspace)
  fastify.get("/runs", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(run).where(eq(run.workspaceId, session.workspaceId)).orderBy(asc(run.startedAt));
    return reply.send({ runs: rows, trace_id: traceId });
  });
};