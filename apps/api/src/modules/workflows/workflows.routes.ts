import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import crypto from "node:crypto";
import { and, asc, desc, eq, or, ilike, sql } from "drizzle-orm";
import { workflow, run, runStep, approval } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { can, filter } from "@harvey/permissions";
import {
  createWorkflowSchema,
  updateWorkflowSchema,
  createWorkflowRunSchema,
  rejectWorkflowRunSchema,
  cancelWorkflowRunSchema,
  listWorkflowRunsQuerySchema,
  type CreateWorkflowInput,
  type UpdateWorkflowInput,
  type CreateWorkflowRunInput,
  type RejectWorkflowRunInput,
  type CancelWorkflowRunInput,
  type ListWorkflowRunsQuery,
} from "./workflows.schemas";

export interface WorkflowsRoutesOptions {
  db: DbClient;
}

export const workflowsRoutes: FastifyPluginAsync<WorkflowsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  const redis = new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", {
    maxRetriesPerRequest: null,
  });
  const runQueue = new Queue("run-workflow", { connection: redis });

  fastify.addHook("onClose", async () => {
    await runQueue.close();
    await redis.quit();
  });

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  async function findWorkflow(idOrSlug: string, workspaceId: string) {
    const isUuid = z.string().uuid().safeParse(idOrSlug).success;
    if (isUuid) {
      const [row] = await db
        .select()
        .from(workflow)
        .where(and(eq(workflow.id, idOrSlug), eq(workflow.workspaceId, workspaceId)));
      if (row) return row;
    }
    const slugName = idOrSlug.replace(/-/g, " ");
    const matches = await db
      .select()
      .from(workflow)
      .where(
        and(
          eq(workflow.workspaceId, workspaceId),
          or(ilike(workflow.name, slugName), ilike(workflow.name, `%${slugName}%`))
        )
      );
    return matches[0] ?? null;
  }

  // GET /workflows — list all workflows in workspace
  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db
      .select()
      .from(workflow)
      .where(eq(workflow.workspaceId, session.workspaceId))
      .orderBy(asc(workflow.createdAt));
    return reply.send({ workflows: rows, trace_id: traceId });
  });

  // POST /workflows — create a new workflow
  fastify.post<{ Body: CreateWorkflowInput }>("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = createWorkflowSchema.parse(request.body);

    const [row] = await db
      .insert(workflow)
      .values({
        workspaceId: session.workspaceId,
        name: body.name,
        definition: body.definition ?? {},
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.WORKFLOW_CREATED,
        resourceType: "workflow",
        resourceId: row.id,
        traceId,
        payload: { name: row.name, version: row.version },
      },
    });

    return reply.status(201).send({ workflow: row, trace_id: traceId });
  });

  // GET /workflows/:id — get workflow details with associated runs
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const row = await findWorkflow(request.params.id, session.workspaceId);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Workflow not found", 404, traceId);
    const id = row.id;

    const runs = await db
      .select()
      .from(run)
      .where(and(eq(run.workspaceId, session.workspaceId), eq(run.refId, id)))
      .orderBy(desc(run.startedAt))
      .limit(50);

    return reply.send({ workflow: row, runs, trace_id: traceId });
  });

  // PATCH /workflows/:id — update workflow definition and increment version
  fastify.patch<{ Params: { id: string }; Body: UpdateWorkflowInput }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const existing = await findWorkflow(request.params.id, session.workspaceId);
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Workflow not found", 404, traceId);
    const id = existing.id;
    const body = updateWorkflowSchema.parse(request.body);

    const updatePayload: Record<string, any> = {
      updatedAt: new Date(),
      version: existing.version + 1,
    };
    if (body.name !== undefined) updatePayload["name"] = body.name;
    if (body.definition !== undefined) updatePayload["definition"] = body.definition;

    const [updated] = await db
      .update(workflow)
      .set(updatePayload)
      .where(and(eq(workflow.id, id), eq(workflow.workspaceId, session.workspaceId)))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.WORKFLOW_UPDATED,
        resourceType: "workflow",
        resourceId: id,
        traceId,
        payload: {
          previous_version: existing.version,
          new_version: updated.version,
          changes: Object.keys(body),
        },
      },
    });

    return reply.send({ workflow: updated, trace_id: traceId });
  });

  // DELETE /workflows/:id — delete a workflow
  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [existing] = await db
      .select()
      .from(workflow)
      .where(and(eq(workflow.id, id), eq(workflow.workspaceId, session.workspaceId)));

    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Workflow not found", 404, traceId);

    await db
      .delete(workflow)
      .where(and(eq(workflow.id, id), eq(workflow.workspaceId, session.workspaceId)));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.WORKFLOW_DELETED,
        resourceType: "workflow",
        resourceId: id,
        traceId,
        payload: { name: existing.name },
      },
    });

    return reply.status(204).send();
  });

  // POST /workflows/:id/runs — initiate a workflow run with optional matter scoping & parameters
  fastify.post<{ Params: { id: string }; Body: CreateWorkflowRunInput }>("/:id/runs", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const existing = await findWorkflow(request.params.id, session.workspaceId);
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Workflow not found", 404, traceId);
    const id = existing.id;
    const body = createWorkflowRunSchema.parse(request.body ?? {});

    const [wf] = await db
      .select()
      .from(workflow)
      .where(and(eq(workflow.id, id), eq(workflow.workspaceId, session.workspaceId)));

    if (!wf) throw new AppError(ErrorCode.NOT_FOUND, "Workflow not found", 404, traceId);

    // If matter scoping is specified, verify permission before creating run
    if (body.matter_id) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: body.matter_id, workspaceId: session.workspaceId },
      });
      if (!allowed) {
        throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
      }
    }

    // If explicit document IDs are specified, verify caller has read permission on every one
    if (body.document_ids && body.document_ids.length > 0) {
      const permittedDocIds = await filter({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        resourceType: "document",
        resourceIds: body.document_ids,
        action: "read",
      });
      if (permittedDocIds.length !== body.document_ids.length) {
        throw new AppError(ErrorCode.NOT_FOUND, "One or more documents not found", 404, traceId);
      }
    }

    const [r] = await db
      .insert(run)
      .values({
        workspaceId: session.workspaceId,
        kind: "workflow",
        refId: id,
        status: "awaiting_approval",
      })
      .returning();

    const [gate] = await db
      .insert(approval)
      .values({
        runId: r.id,
        action: "execute_workflow",
        payload: {
          workflow_id: id,
          name: wf.name,
          matter_id: body.matter_id ?? null,
          document_ids: body.document_ids ?? null,
          input: body.input ?? null,
          parameters: body.parameters ?? null,
        },
        status: "pending",
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.JOB_ENQUEUED,
        resourceType: "approval",
        resourceId: gate.id,
        traceId,
        payload: {
          run_id: r.id,
          workflow_id: id,
          status: "awaiting_approval",
          matter_id: body.matter_id ?? null,
        },
      },
    });

    return reply.status(202).send({ run: r, approval: gate, trace_id: traceId });
  });

  // POST /workflows/runs/:id/approve — approve pending workflow run
  fastify.post<{ Params: { id: string } }>("/runs/:id/approve", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [r] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));

    if (!r) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);

    const [gate] = await db
      .select()
      .from(approval)
      .where(and(eq(approval.runId, r.id), eq(approval.status, "pending")));

    if (!gate) throw new AppError(ErrorCode.CONFLICT, "Run is not awaiting approval", 409, traceId);

    await db
      .update(approval)
      .set({ status: "approved", decidedBy: session.userId, decidedAt: new Date() })
      .where(eq(approval.id, gate.id));

    await db.update(run).set({ status: "pending" }).where(eq(run.id, r.id));

    await runQueue.add(
      "run",
      { runId: r.id },
      { jobId: r.id, attempts: 3, backoff: { type: "exponential", delay: 1000 } }
    );

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.TOOL_APPROVED,
        resourceType: "run",
        resourceId: r.id,
        traceId,
        payload: { approval_id: gate.id, kind: "workflow" },
      },
    });

    return reply.send({ run: { ...r, status: "pending" }, trace_id: traceId });
  });

  // POST /workflows/runs/:id/reject — reject workflow approval gate with optional reason
  fastify.post<{ Params: { id: string }; Body: RejectWorkflowRunInput }>("/runs/:id/reject", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = rejectWorkflowRunSchema.parse(request.body ?? {});

    const [r] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));

    if (!r) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);

    const [gate] = await db
      .select()
      .from(approval)
      .where(and(eq(approval.runId, r.id), eq(approval.status, "pending")));

    if (!gate) throw new AppError(ErrorCode.CONFLICT, "Run is not awaiting approval", 409, traceId);

    await db
      .update(approval)
      .set({
        status: "rejected",
        decidedBy: session.userId,
        decidedAt: new Date(),
        payload: sql`${approval.payload} || ${JSON.stringify({ rejection_reason: body.reason ?? null })}::jsonb`,
      })
      .where(eq(approval.id, gate.id));

    await db
      .update(run)
      .set({ status: "cancelled", finishedAt: new Date(), error: body.reason ?? "Rejected by user" })
      .where(eq(run.id, r.id));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.TOOL_REJECTED,
        resourceType: "run",
        resourceId: r.id,
        traceId,
        payload: { approval_id: gate.id, kind: "workflow", reason: body.reason ?? null },
      },
    });

    return reply.send({ run: { ...r, status: "cancelled" }, trace_id: traceId });
  });

  // POST /workflows/runs/:id/cancel — cancel an in-flight, queued, or awaiting-approval workflow run
  fastify.post<{ Params: { id: string }; Body: CancelWorkflowRunInput }>("/runs/:id/cancel", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = cancelWorkflowRunSchema.parse(request.body ?? {});

    const [r] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));

    if (!r) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);

    if (["completed", "failed", "cancelled"].includes(r.status)) {
      throw new AppError(ErrorCode.CONFLICT, `Run is already in terminal state: ${r.status}`, 409, traceId);
    }

    // If job is in queue waiting/delayed, remove it
    try {
      const job = await runQueue.getJob(r.id);
      if (job) {
        await job.remove();
      }
    } catch (err) {
      logger.warn({ runId: r.id, err }, "Failed to remove job from run-workflow queue during cancellation");
    }

    // Cancel approval if pending
    await db
      .update(approval)
      .set({
        status: "rejected",
        decidedBy: session.userId,
        decidedAt: new Date(),
        payload: sql`${approval.payload} || ${JSON.stringify({ cancellation_reason: body.reason ?? "Cancelled by user" })}::jsonb`,
      })
      .where(and(eq(approval.runId, r.id), eq(approval.status, "pending")));

    const [updatedRun] = await db
      .update(run)
      .set({
        status: "cancelled",
        finishedAt: new Date(),
        error: body.reason ?? "Cancelled by user",
      })
      .where(eq(run.id, r.id))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.WORKFLOW_CANCELLED,
        resourceType: "run",
        resourceId: r.id,
        traceId,
        payload: { kind: "workflow", status: "cancelled", reason: body.reason ?? null },
      },
    });

    return reply.send({ run: updatedRun, trace_id: traceId });
  });

  // GET /workflows/runs/:id — get run with its step trace
  fastify.get<{ Params: { id: string } }>("/runs/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [r] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));

    if (!r) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);

    const steps = await db
      .select()
      .from(runStep)
      .where(eq(runStep.runId, id))
      .orderBy(asc(runStep.ord));

    const gates = await db.select().from(approval).where(eq(approval.runId, id));

    return reply.send({ run: r, steps, approvals: gates, trace_id: traceId });
  });

  // GET /workflows/runs/:id/artifacts — extract structured work product created by the run
  fastify.get<{ Params: { id: string } }>("/runs/:id/artifacts", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [r] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));

    if (!r) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);

    const steps = await db
      .select()
      .from(runStep)
      .where(eq(runStep.runId, id))
      .orderBy(asc(runStep.ord));

    const drafts: Array<{ documentId: string; title: string; version: number }> = [];
    const tableUpdates: Array<{ tableId: string; rowId: string; columnId: string; value: unknown }> = [];
    const citations: Array<unknown> = [];

    for (const s of steps) {
      const out = (s.output as Record<string, any>) ?? {};
      const data = out["data"] as Record<string, any> | undefined;

      if (data && data["documentId"] && data["title"]) {
        drafts.push({
          documentId: data["documentId"],
          title: data["title"],
          version: data["version"] ?? 1,
        });
      }

      if (data && data["tableId"] && data["rowId"] && data["columnId"]) {
        tableUpdates.push({
          tableId: data["tableId"],
          rowId: data["rowId"],
          columnId: data["columnId"],
          value: data["value"],
        });
      }

      if (Array.isArray(out["citations"])) {
        citations.push(...out["citations"]);
      }
    }

    return reply.send({
      run_id: id,
      drafts,
      table_updates: tableUpdates,
      citations,
      trace_id: traceId,
    });
  });

  // GET /workflows/runs/:id/stream — SSE live stream for run progress and steps
  fastify.get<{ Params: { id: string } }>("/runs/:id/stream", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [initialRun] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));

    if (!initialRun) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);

    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const sendEvent = (event: string, data: Record<string, unknown>) => {
      reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent("run", { run: initialRun });

    const seenStepIds = new Set<string>();
    let isTerminated = false;

    const poll = async () => {
      if (isTerminated) return;

      try {
        const [currentRun] = await db
          .select()
          .from(run)
          .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));

        if (!currentRun) {
          sendEvent("error", { message: "Run no longer exists" });
          cleanup();
          return;
        }

        const steps = await db
          .select()
          .from(runStep)
          .where(eq(runStep.runId, id))
          .orderBy(asc(runStep.ord));

        for (const s of steps) {
          const key = `${s.id}-${s.status}`;
          if (!seenStepIds.has(key)) {
            seenStepIds.add(key);
            sendEvent("step", { step: s });

            const output = s.output as Record<string, unknown> | null;
            if (output && Array.isArray(output["citations"])) {
              for (const citation of output["citations"]) {
                sendEvent("citation", { citation, stepOrd: s.ord });
              }
            }
          }
        }

        if (["completed", "failed", "cancelled"].includes(currentRun.status)) {
          sendEvent("run", { run: currentRun });
          sendEvent("done", {
            runId: currentRun.id,
            status: currentRun.status,
            error: currentRun.error ?? null,
          });
          cleanup();
        }
      } catch (err) {
        logger.error({ err, runId: id }, "workflows.stream polling error");
        sendEvent("error", { message: "Internal streaming error" });
        cleanup();
      }
    };

    const pollInterval = setInterval(() => {
      void poll();
    }, 750);

    const heartbeatInterval = setInterval(() => {
      if (!isTerminated) {
        reply.raw.write(": heartbeat\n\n");
      }
    }, 15000);

    const cleanup = () => {
      if (isTerminated) return;
      isTerminated = true;
      clearInterval(pollInterval);
      clearInterval(heartbeatInterval);
      try {
        reply.raw.end();
      } catch {
        // stream already closed
      }
    };

    request.raw.on("close", cleanup);
    request.raw.on("error", cleanup);

    // Initial check immediately
    void poll();
  });

  // GET /workflows/runs — paginated workspace-wide workflow runs
  fastify.get<{ Querystring: ListWorkflowRunsQuery }>("/runs", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const query = listWorkflowRunsQuerySchema.parse(request.query ?? {});

    const conditions = [
      eq(run.workspaceId, session.workspaceId),
      eq(run.kind, "workflow"),
    ];

    if (query.status) {
      conditions.push(eq(run.status, query.status));
    }

    if (query.cursor) {
      conditions.push(sql`${run.startedAt} < ${new Date(query.cursor)}`);
    }

    const rows = await db
      .select()
      .from(run)
      .where(and(...conditions))
      .orderBy(desc(run.startedAt))
      .limit(query.limit + 1);

    const hasMore = rows.length > query.limit;
    const items = hasMore ? rows.slice(0, query.limit) : rows;
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].startedAt.toISOString() : null;

    return reply.send({
      runs: items,
      next_cursor: nextCursor,
      trace_id: traceId,
    });
  });
};
