import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import crypto from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { approval, run } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import {
  rejectApprovalSchema,
  listApprovalsQuerySchema,
  type RejectApprovalInput,
  type ListApprovalsQuery,
} from "./approvals.schemas";

export interface ApprovalsRoutesOptions {
  db: DbClient;
}

export const approvalsRoutes: FastifyPluginAsync<ApprovalsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  const redis = new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", {
    maxRetriesPerRequest: null,
  });
  const agentQueue = new Queue("run-agent", { connection: redis });
  const workflowQueue = new Queue("run-workflow", { connection: redis });

  fastify.addHook("onClose", async () => {
    await agentQueue.close();
    await workflowQueue.close();
    await redis.quit();
  });

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /approvals — list workspace approvals
  fastify.get<{ Querystring: ListApprovalsQuery }>("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const query = listApprovalsQuerySchema.parse(request.query ?? {});

    const rows = await db
      .select({
        approval: approval,
        run: run,
      })
      .from(approval)
      .innerJoin(run, eq(approval.runId, run.id))
      .where(and(
        eq(run.workspaceId, session.workspaceId),
        ...(query.status ? [eq(approval.status, query.status)] : []),
      ))
      .orderBy(desc(approval.createdAt))
      .limit(query.limit);

    return reply.send({ approvals: rows, trace_id: traceId });
  });

  // GET /approvals/:id — get single approval
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [row] = await db
      .select({
        approval: approval,
        run: run,
      })
      .from(approval)
      .innerJoin(run, eq(approval.runId, run.id))
      .where(and(
        eq(approval.id, id),
        eq(run.workspaceId, session.workspaceId),
      ));

    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Approval gate not found", 404, traceId);

    return reply.send({ ...row, trace_id: traceId });
  });

  // POST /approvals/:id/approve — approve gate and enqueue run
  fastify.post<{ Params: { id: string } }>("/:id/approve", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [row] = await db
      .select({
        approval: approval,
        run: run,
      })
      .from(approval)
      .innerJoin(run, eq(approval.runId, run.id))
      .where(and(
        eq(approval.id, id),
        eq(run.workspaceId, session.workspaceId),
      ));

    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Approval gate not found", 404, traceId);
    if (row.approval.status !== "pending") {
      throw new AppError(ErrorCode.CONFLICT, `Approval is already decided: ${row.approval.status}`, 409, traceId);
    }

    const [updatedApproval] = await db
      .update(approval)
      .set({
        status: "approved",
        decidedBy: session.userId,
        decidedAt: new Date(),
      })
      .where(eq(approval.id, id))
      .returning();

    const [updatedRun] = await db
      .update(run)
      .set({ status: "pending" })
      .where(eq(run.id, row.run.id))
      .returning();

    const targetQueue = row.run.kind === "agent" ? agentQueue : workflowQueue;
    await targetQueue.add(
      "run",
      { runId: row.run.id },
      { jobId: row.run.id, attempts: 3, backoff: { type: "exponential", delay: 1000 } }
    );

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.TOOL_APPROVED,
        resourceType: "approval",
        resourceId: id,
        traceId,
        payload: { run_id: row.run.id, action: row.approval.action, kind: row.run.kind },
      },
    });

    return reply.send({ approval: updatedApproval, run: updatedRun, trace_id: traceId });
  });

  // POST /approvals/:id/reject — reject gate with reason and cancel run
  fastify.post<{ Params: { id: string }; Body: RejectApprovalInput }>("/:id/reject", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = rejectApprovalSchema.parse(request.body ?? {});

    const [row] = await db
      .select({
        approval: approval,
        run: run,
      })
      .from(approval)
      .innerJoin(run, eq(approval.runId, run.id))
      .where(and(
        eq(approval.id, id),
        eq(run.workspaceId, session.workspaceId),
      ));

    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Approval gate not found", 404, traceId);
    if (row.approval.status !== "pending") {
      throw new AppError(ErrorCode.CONFLICT, `Approval is already decided: ${row.approval.status}`, 409, traceId);
    }

    const [updatedApproval] = await db
      .update(approval)
      .set({
        status: "rejected",
        decidedBy: session.userId,
        decidedAt: new Date(),
        payload: sql`${approval.payload} || ${JSON.stringify({ rejection_reason: body.reason ?? null })}::jsonb`,
      })
      .where(eq(approval.id, id))
      .returning();

    const [updatedRun] = await db
      .update(run)
      .set({
        status: "cancelled",
        finishedAt: new Date(),
        error: body.reason ?? "Rejected by user",
      })
      .where(eq(run.id, row.run.id))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.TOOL_REJECTED,
        resourceType: "approval",
        resourceId: id,
        traceId,
        payload: {
          run_id: row.run.id,
          action: row.approval.action,
          kind: row.run.kind,
          reason: body.reason ?? null,
        },
      },
    });

    return reply.send({ approval: updatedApproval, run: updatedRun, trace_id: traceId });
  });
};
