import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, desc, eq, ne, or, ilike, sql } from "drizzle-orm";
import { agent, agentHandoff, run, runStep, approval, agentTrigger, userMemory } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { can } from "@harvey/permissions";
import { orchestrateMultiAgentRun } from "@harvey/runner";
import {
  createAgentSchema,
  updateAgentSchema,
  createAgentRunSchema,
  rejectAgentRunSchema,
  cancelAgentRunSchema,
  listRunsQuerySchema,
  listAgentRunsQuerySchema,
  createAgentTriggerSchema,
  updateAgentTriggerSchema,
  cloneAgentSchema,
  testAgentSchema,
  type CreateAgentInput,
  type UpdateAgentInput,
  type CreateAgentRunInput,
  type RejectAgentRunInput,
  type CancelAgentRunInput,
  type ListRunsQueryInput,
  type ListAgentRunsQueryInput,
  type CreateAgentTriggerInput,
  type UpdateAgentTriggerInput,
  type CloneAgentInput,
  type TestAgentInput,
} from "./agents.schemas";
import { getProvider } from "@harvey/models";
import { search } from "@harvey/retrieval";
import { listTools } from "@harvey/tools";
import crypto from "node:crypto";
import { Queue } from "bullmq";
import IORedis from "ioredis";

export interface AgentsRoutesOptions {
  db: DbClient;
}

export const agentsRoutes: FastifyPluginAsync<AgentsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  const redis = new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", {
    maxRetriesPerRequest: null,
  });
  const agentRunQueue = new Queue("run-agent", { connection: redis });
  const triggerQueue = new Queue("trigger-scheduler", { connection: redis });

  fastify.addHook("onClose", async () => {
    await agentRunQueue.close();
    await triggerQueue.close();
    await redis.quit();
  });

  async function removeRepeatableTriggerJob(triggerId: string) {
    try {
      const repeatableJobs = await triggerQueue.getRepeatableJobs();
      for (const j of repeatableJobs) {
        if (j.id === triggerId || j.key.includes(triggerId)) {
          await triggerQueue.removeRepeatableByKey(j.key);
        }
      }
    } catch (err) {
      logger.error({ err, triggerId }, "agents.removeRepeatableTriggerJob failed");
    }
  }

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  async function findAgent(idOrSlug: string, workspaceId: string) {
    const isUuid = z.string().uuid().safeParse(idOrSlug).success;
    if (isUuid) {
      const [row] = await db
        .select()
        .from(agent)
        .where(and(eq(agent.id, idOrSlug), eq(agent.workspaceId, workspaceId)));
      if (row) return row;
    }
    const slugName = idOrSlug.replace(/-/g, " ");
    const matches = await db
      .select()
      .from(agent)
      .where(
        and(
          eq(agent.workspaceId, workspaceId),
          or(ilike(agent.name, slugName), ilike(agent.name, `%${slugName}%`))
        )
      );
    return matches[0] ?? null;
  }

  // GET /agents — list agents in the workspace
  fastify.get<{ Querystring: { include_archived?: string } }>("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const includeArchived = request.query?.include_archived === "true";

    const conditions = [eq(agent.workspaceId, session.workspaceId)];
    if (!includeArchived) {
      conditions.push(ne(agent.status, "archived"));
    }

    const rows = await db
      .select()
      .from(agent)
      .where(and(...conditions))
      .orderBy(asc(agent.createdAt));

    return reply.send({ agents: rows, trace_id: traceId });
  });

  // GET /agents/runs — query and list agent runs across the workspace
  fastify.get<{ Querystring: ListRunsQueryInput }>("/runs", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const query = listRunsQuerySchema.parse(request.query ?? {});

    const conditions = [
      eq(run.workspaceId, session.workspaceId),
      eq(run.kind, "agent"),
    ];
    if (query.status) {
      conditions.push(eq(run.status, query.status));
    }
    if (query.agent_id) {
      conditions.push(eq(run.refId, query.agent_id));
    }

    const runs = await db
      .select()
      .from(run)
      .where(and(...conditions))
      .orderBy(desc(run.startedAt))
      .limit(query.limit)
      .offset(query.offset);

    return reply.send({
      runs,
      limit: query.limit,
      offset: query.offset,
      trace_id: traceId,
    });
  });

  // GET /agents/:id — agent detail + paginated runs + triggers
  fastify.get<{ Params: { id: string }; Querystring: ListAgentRunsQueryInput }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const row = await findAgent(request.params.id, session.workspaceId);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Agent not found", 404, traceId);
    const id = row.id;
    const query = listAgentRunsQuerySchema.parse(request.query ?? {});

    const conditions = [
      eq(run.workspaceId, session.workspaceId),
      eq(run.refId, id),
    ];
    if (query.status) {
      conditions.push(eq(run.status, query.status));
    }

    const runs = await db
      .select()
      .from(run)
      .where(and(...conditions))
      .orderBy(desc(run.startedAt))
      .limit(query.limit)
      .offset(query.offset);

    const triggers = await db
      .select()
      .from(agentTrigger)
      .where(eq(agentTrigger.agentId, id))
      .orderBy(asc(agentTrigger.createdAt));

    return reply.send({ agent: row, runs, triggers, trace_id: traceId });
  });

  // POST /agents — create new agent
  fastify.post<{ Body: CreateAgentInput }>("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = createAgentSchema.parse(request.body);

    const [row] = await db
      .insert(agent)
      .values({
        workspaceId: session.workspaceId,
        name: body.name,
        instructions: body.instructions ?? "",
        config: body.config ?? {},
        ownerId: session.userId,
        status: "draft",
        version: 1,
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.AGENT_CREATED,
        resourceType: "agent",
        resourceId: row.id,
        traceId,
        payload: { name: row.name, status: row.status },
      },
    });

    return reply.status(201).send({ agent: row, trace_id: traceId });
  });

  // PATCH /agents/:id — update agent instructions, configuration, or status
  fastify.patch<{ Params: { id: string }; Body: UpdateAgentInput }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const existing = await findAgent(request.params.id, session.workspaceId);
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Agent not found", 404, traceId);
    const id = existing.id;

    const body = updateAgentSchema.parse(request.body);
    if (Object.keys(body).length === 0) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "At least one agent field must be updated", 400, traceId);
    }

    const [updated] = await db
      .update(agent)
      .set({
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.instructions !== undefined ? { instructions: body.instructions } : {}),
        ...(body.config !== undefined ? { config: body.config } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        version: sql`${agent.version} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(agent.id, id))
      .returning();

    // If status became archived, remove all active trigger schedules
    if (updated.status === "archived") {
      const activeTrigs = await db.select().from(agentTrigger).where(eq(agentTrigger.agentId, id));
      for (const t of activeTrigs) {
        await removeRepeatableTriggerJob(t.id);
      }
      await db.update(agentTrigger).set({ enabled: false }).where(eq(agentTrigger.agentId, id));
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.AGENT_UPDATED,
        resourceType: "agent",
        resourceId: updated.id,
        traceId,
        payload: { changes: body, new_version: updated.version },
      },
    });

    return reply.send({ agent: updated, trace_id: traceId });
  });

  // DELETE /agents/:id — soft delete (archive) agent & disable triggers
  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const existing = await findAgent(request.params.id, session.workspaceId);
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Agent not found", 404, traceId);
    const id = existing.id;

    const [archived] = await db
      .update(agent)
      .set({
        status: "archived",
        updatedAt: new Date(),
      })
      .where(eq(agent.id, id))
      .returning();

    // Remove BullMQ repeatable jobs and disable all triggers
    const activeTrigs = await db.select().from(agentTrigger).where(eq(agentTrigger.agentId, id));
    for (const t of activeTrigs) {
      await removeRepeatableTriggerJob(t.id);
    }
    await db.update(agentTrigger).set({ enabled: false }).where(eq(agentTrigger.agentId, id));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.AGENT_DELETED,
        resourceType: "agent",
        resourceId: archived.id,
        traceId,
        payload: { previous_status: existing.status },
      },
    });

    return reply.send({ ok: true, id: archived.id, status: "archived", trace_id: traceId });
  });

  // POST /agents/test — ephemeral dry-run with draft instructions and sample query
  fastify.post<{ Body: TestAgentInput }>("/test", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = testAgentSchema.parse(request.body);

    if (body.matter_id) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: body.matter_id, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const searchQuery = [body.input, body.instructions].filter(Boolean).join(" ");
    let retrieved = await search({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      matterId: body.matter_id,
      query: searchQuery || "summary",
      limit: 8,
    });

    if (body.document_ids && body.document_ids.length > 0) {
      const docSet = new Set(body.document_ids);
      retrieved = retrieved.filter((chunk) => docSet.has(chunk.documentId));
    }

    let outputText = "";
    const citations: Array<{ index: number; documentId: string; documentName: string; page: number }> = [];

    if (retrieved.length === 0) {
      outputText = "No relevant documents found within your permitted scope to address this test request.";
    } else {
      const sourceContext = retrieved.map((row, index) =>
        `[${index + 1}] ${row.documentName}, page ${row.page}: ${row.text}`,
      ).join("\n");

      const provider = getProvider();
      const systemPrompt = [
        body.instructions,
        body.parameters ? `Parameters: ${JSON.stringify(body.parameters)}` : "",
        "Answer only from the sources below. Cite factual claims with [n]. If sources do not support the claim, do not assert it.",
      ].filter(Boolean).join("\n\n");

      const userPrompt = [
        `Request: ${body.input}`,
        `Sources:\n${sourceContext}`,
        "Execute your instructions.",
      ].join("\n\n");

      const res = await provider.complete({
        model: "stub",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      });

      outputText = res.text;
      for (let i = 0; i < retrieved.length; i++) {
        citations.push({
          index: i + 1,
          documentId: retrieved[i].documentId,
          documentName: retrieved[i].documentName,
          page: retrieved[i].page,
        });
      }
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.MODEL_COMPLETION,
        resourceType: "agent",
        resourceId: "test-run",
        traceId,
        payload: { dry_run: true, chunks_count: retrieved.length },
      },
    });

    return reply.send({
      output: outputText,
      citations,
      chunks_count: retrieved.length,
      trace_id: traceId,
    });
  });

  // POST /agents/:id/clone — duplicate an agent into a draft copy
  fastify.post<{ Params: { id: string }; Body: CloneAgentInput }>("/:id/clone", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const source = await findAgent(request.params.id, session.workspaceId);
    if (!source) throw new AppError(ErrorCode.NOT_FOUND, "Source agent not found", 404, traceId);
    const id = source.id;
    const body = cloneAgentSchema.parse(request.body ?? {});

    const cloneName = body.name ?? `${source.name} (Copy)`;

    const [cloned] = await db
      .insert(agent)
      .values({
        workspaceId: session.workspaceId,
        name: cloneName,
        instructions: source.instructions,
        config: source.config,
        status: "draft",
        ownerId: session.userId,
        version: 1,
      })
      .returning();

    // Copy triggers as disabled by default
    const existingTriggers = await db
      .select()
      .from(agentTrigger)
      .where(eq(agentTrigger.agentId, id));

    for (const t of existingTriggers) {
      await db.insert(agentTrigger).values({
        agentId: cloned.id,
        kind: t.kind,
        schedule: t.schedule,
        eventFilter: t.eventFilter,
        enabled: false,
      });
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.AGENT_CREATED,
        resourceType: "agent",
        resourceId: cloned.id,
        traceId,
        payload: { cloned_from: id, name: cloned.name },
      },
    });

    return reply.status(201).send({ agent: cloned, trace_id: traceId });
  });

  // GET /agents/tools — list available tools for agent authoring
  fastify.get("/tools", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireSession(request);
    const tools = listTools().map((t) => ({
      name: t.name,
      description: t.description,
      is_mutating: t.isMutating,
      parameters: t.parameters,
    }));
    return reply.send({ tools, trace_id: traceId });
  });

  // POST /agents/:id/runs — initiate run (awaiting approval)
  fastify.post<{ Params: { id: string }; Body: CreateAgentRunInput }>("/:id/runs", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const ag = await findAgent(request.params.id, session.workspaceId);
    if (!ag) throw new AppError(ErrorCode.NOT_FOUND, "Agent not found", 404, traceId);
    const id = ag.id;
    const body = createAgentRunSchema.parse(request.body ?? {});

    if (body.matter_id) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "read",
        resource: { type: "matter", id: body.matter_id, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const userMemories = await db
      .select({
        category: userMemory.category,
        content: userMemory.content,
      })
      .from(userMemory)
      .where(
        and(
          eq(userMemory.workspaceId, session.workspaceId),
          eq(userMemory.userId, session.userId),
          eq(userMemory.enabled, true),
        ),
      )
      .orderBy(desc(userMemory.createdAt));

    const [r] = await db
      .insert(run)
      .values({
        workspaceId: session.workspaceId,
        kind: "agent",
        refId: id,
        status: "awaiting_approval",
      })
      .returning();

    const [gate] = await db
      .insert(approval)
      .values({
        runId: r.id,
        action: "execute_agent",
        payload: {
          agent_id: id,
          name: ag.name,
          matter_id: body.matter_id,
          document_ids: body.document_ids,
          input: body.input,
          parameters: body.parameters,
          attachments: body.attachments ?? [],
          output_format: body.output_format ?? "markdown",
          user_memories: userMemories,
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
          status: "awaiting_approval",
          matter_id: body.matter_id,
          memory_count: userMemories.length,
          attachment_count: body.attachments?.length ?? 0,
          output_format: body.output_format ?? "markdown",
        },
      },
    });

    return reply.status(202).send({ run: r, approval: gate, trace_id: traceId });
  });

  // POST /agents/runs/:id/approve — approve run and dispatch to BullMQ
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

    await agentRunQueue.add(
      "run",
      { runId: r.id },
      { jobId: r.id, attempts: 3, backoff: { type: "exponential", delay: 1000 } },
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
        payload: { approval_id: gate.id },
      },
    });

    return reply.send({ run: { ...r, status: "pending" }, trace_id: traceId });
  });

  // POST /agents/runs/:id/reject — reject run with optional reason
  fastify.post<{ Params: { id: string }; Body: RejectAgentRunInput }>("/runs/:id/reject", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = rejectAgentRunSchema.parse(request.body ?? {});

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

    const payload = {
      ...((gate.payload as Record<string, unknown>) ?? {}),
      ...(body.reason ? { rejection_reason: body.reason } : {}),
    };

    await db
      .update(approval)
      .set({
        status: "rejected",
        decidedBy: session.userId,
        decidedAt: new Date(),
        payload,
      })
      .where(eq(approval.id, gate.id));

    await db
      .update(run)
      .set({
        status: "cancelled",
        finishedAt: new Date(),
        error: body.reason ?? "Rejected by reviewer",
      })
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
        payload: { approval_id: gate.id, kind: "agent", reason: body.reason ?? null },
      },
    });

    return reply.send({ run: { ...r, status: "cancelled", error: body.reason ?? null }, trace_id: traceId });
  });

  // POST /agents/runs/:id/cancel — cancel in-flight or queued run
  fastify.post<{ Params: { id: string }; Body: CancelAgentRunInput }>("/runs/:id/cancel", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = cancelAgentRunSchema.parse(request.body ?? {});

    const [r] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));

    if (!r) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);

    if (r.status === "completed" || r.status === "failed" || r.status === "cancelled") {
      throw new AppError(ErrorCode.CONFLICT, `Run is already ${r.status}`, 409, traceId);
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
        action: AuditAction.TOOL_REJECTED,
        resourceType: "run",
        resourceId: r.id,
        traceId,
        payload: { kind: "agent", status: "cancelled", reason: body.reason ?? null },
      },
    });

    return reply.send({ run: updatedRun, trace_id: traceId });
  });

  // GET /agents/runs/:id — get run snapshot trace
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
    const gatePayload = (gates[0]?.payload as Record<string, unknown> | undefined) ?? {};
    const outputFormat = typeof gatePayload["output_format"] === "string" ? gatePayload["output_format"] : "markdown";
    const attachments = Array.isArray(gatePayload["attachments"])
      ? (gatePayload["attachments"] as Array<{ name: string; kind: string; summary?: string }>)
      : [];

    const richOutput =
      outputFormat === "slides"
        ? {
            format: "slides",
            slides: [
              { title: String(gatePayload["name"] ?? "Executive Summary"), bullets: [String(gatePayload["input"] ?? "Matter analysis initiated"), `${attachments.length} multimodal attachment(s) ingested`] },
              ...steps.map((s, idx) => ({
                title: `Step ${idx + 1}: ${s.name}`,
                bullets: [typeof s.output === "string" ? s.output.slice(0, 180) : JSON.stringify(s.output ?? s.status).slice(0, 180)],
              })),
            ],
          }
        : outputFormat === "report"
          ? {
              format: "report",
              sections: [
                { heading: "Scope & Multimodal Inputs", body: `${attachments.length} attachment(s): ${attachments.map((a) => `${a.name} (${a.kind})`).join(", ") || "None"}` },
                ...steps.map((s) => ({
                  heading: s.name,
                  body: typeof s.output === "string" ? s.output : JSON.stringify(s.output ?? { status: s.status }),
                })),
              ],
            }
          : outputFormat === "interactive_page"
            ? {
                format: "interactive_page",
                cards: steps.map((s, idx) => ({
                  id: s.id,
                  order: idx + 1,
                  title: s.name,
                  status: s.status,
                  detail: typeof s.output === "string" ? s.output : JSON.stringify(s.output ?? {}),
                })),
                attachments,
              }
            : null;

    return reply.send({ run: r, steps, approvals: gates, rich_output: richOutput, attachments, output_format: outputFormat, trace_id: traceId });
  });

  // POST /agents/runs/:id/nudge — request human judgment during/before an agent run
  fastify.post<{ Params: { id: string } }>("/runs/:id/nudge", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = z
      .object({
        question: z.string().trim().min(1).max(500),
        options: z.array(z.string().trim().min(1).max(200)).max(6).optional().default([]),
        stepName: z.string().trim().max(120).optional(),
      })
      .parse(request.body ?? {});

    const [r] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));
    if (!r) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);

    const [nudge] = await db
      .insert(approval)
      .values({
        runId: r.id,
        action: "judgment_nudge",
        payload: {
          question: body.question,
          options: body.options,
          step_name: body.stepName ?? null,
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
        action: "agent.judgment_requested",
        resourceType: "approval",
        resourceId: nudge.id,
        traceId,
        payload: { run_id: r.id, question: body.question },
      },
    });

    return reply.status(201).send({ nudge, trace_id: traceId });
  });

  // POST /agents/runs/:id/nudge/respond — record human judgment decision for a pending nudge
  fastify.post<{ Params: { id: string } }>("/runs/:id/nudge/respond", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = z
      .object({
        nudgeId: z.string().uuid().optional(),
        decision: z.string().trim().min(1).max(500),
        notes: z.string().trim().max(1000).optional(),
      })
      .parse(request.body ?? {});

    const [r] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));
    if (!r) throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);

    const [pending] = await db
      .select()
      .from(approval)
      .where(
        and(
          eq(approval.runId, r.id),
          eq(approval.action, "judgment_nudge"),
          eq(approval.status, "pending"),
          ...(body.nudgeId ? [eq(approval.id, body.nudgeId)] : []),
        ),
      )
      .limit(1);

    if (!pending) {
      throw new AppError(ErrorCode.CONFLICT, "No pending judgment nudge found for this run", 409, traceId);
    }

    const existingPayload = (pending.payload ?? {}) as Record<string, unknown>;
    const [updated] = await db
      .update(approval)
      .set({
        status: "approved",
        decidedBy: session.userId,
        decidedAt: new Date(),
        payload: {
          ...existingPayload,
          decision: body.decision,
          notes: body.notes ?? null,
        },
      })
      .where(eq(approval.id, pending.id))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "agent.judgment_recorded",
        resourceType: "approval",
        resourceId: pending.id,
        traceId,
        payload: { run_id: r.id, decision: body.decision },
      },
    });

    return reply.send({ nudge: updated, trace_id: traceId });
  });

  // GET /agents/runs/:id/artifacts — extract structured work product created by the run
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

  // GET /agents/runs/:id/stream — SSE live stream for run progress and steps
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
    reply.hijack();

    let connected = true;
    const onClose = () => {
      connected = false;
    };
    reply.raw.on("close", onClose);

    const send = (event: string, data: unknown) => {
      if (connected && !reply.raw.destroyed) {
        reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    let lastStepOrd = -1;
    let lastStatus = "";

    try {
      while (connected && !reply.raw.destroyed) {
        const [currentRun] = await db
          .select()
          .from(run)
          .where(and(eq(run.id, id), eq(run.workspaceId, session.workspaceId)));

        if (!currentRun) {
          send("error", { message: "Run not found", trace_id: traceId });
          break;
        }

        // Emit run status change
        if (currentRun.status !== lastStatus) {
          lastStatus = currentRun.status;
          send("run", {
            id: currentRun.id,
            status: currentRun.status,
            error: currentRun.error ?? null,
            finishedAt: currentRun.finishedAt ?? null,
          });
        }

        // Fetch new steps
        const newSteps = await db
          .select()
          .from(runStep)
          .where(and(eq(runStep.runId, id), sql`${runStep.ord} > ${lastStepOrd}`))
          .orderBy(asc(runStep.ord));

        for (const st of newSteps) {
          lastStepOrd = Math.max(lastStepOrd, st.ord);
          send("step", st);

          // If step output carries citations, emit citation events
          const output = st.output as { citations?: unknown[] } | null;
          if (output && Array.isArray(output.citations)) {
            for (const citation of output.citations) {
              send("citation", citation);
            }
          }
        }

        // Terminal states
        if (currentRun.status === "completed") {
          send("done", {
            status: "completed",
            stepsCount: lastStepOrd + 1,
            finishedAt: currentRun.finishedAt,
          });
          break;
        }

        if (currentRun.status === "failed" || currentRun.status === "cancelled") {
          send("done", {
            status: currentRun.status,
            error: currentRun.error ?? `Run ${currentRun.status}`,
            finishedAt: currentRun.finishedAt,
          });
          break;
        }

        // Keep-alive heartbeat
        reply.raw.write(": keep-alive\n\n");
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    } catch (err) {
      logger.error({ err, runId: id }, "agents.stream failed");
      send("error", { message: (err as Error).message, trace_id: traceId });
    } finally {
      if (!reply.raw.destroyed) {
        reply.raw.end();
      }
    }
  });

  // GET /agents/:id/triggers — list triggers
  fastify.get<{ Params: { id: string } }>("/:id/triggers", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [ag] = await db
      .select()
      .from(agent)
      .where(and(eq(agent.id, id), eq(agent.workspaceId, session.workspaceId)));

    if (!ag) throw new AppError(ErrorCode.NOT_FOUND, "Agent not found", 404, traceId);

    const rows = await db
      .select()
      .from(agentTrigger)
      .where(eq(agentTrigger.agentId, id))
      .orderBy(asc(agentTrigger.createdAt));

    return reply.send({ triggers: rows, trace_id: traceId });
  });

  // POST /agents/:id/triggers — create trigger
  fastify.post<{ Params: { id: string }; Body: CreateAgentTriggerInput }>("/:id/triggers", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);

    const [ag] = await db
      .select()
      .from(agent)
      .where(and(eq(agent.id, id), eq(agent.workspaceId, session.workspaceId)));

    if (!ag) throw new AppError(ErrorCode.NOT_FOUND, "Agent not found", 404, traceId);

    const body = createAgentTriggerSchema.parse(request.body);

    const [row] = await db
      .insert(agentTrigger)
      .values({
        agentId: id,
        kind: body.kind,
        schedule: body.schedule ?? null,
        eventFilter: body.eventFilter ?? null,
        enabled: body.enabled,
      })
      .returning();

    // If schedule trigger is enabled and has a cron pattern, register in BullMQ
    if (row.kind === "schedule" && row.schedule && row.enabled) {
      await triggerQueue.add(
        "dispatch-trigger",
        { triggerId: row.id },
        { jobId: row.id, repeat: { pattern: row.schedule } },
      );
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.AGENT_CREATED,
        resourceType: "agent_trigger",
        resourceId: row.id,
        traceId,
        payload: { agent_id: id, kind: body.kind, schedule: body.schedule ?? null },
      },
    });

    return reply.status(201).send({ trigger: row, trace_id: traceId });
  });

  // PATCH /agents/:id/triggers/:triggerId — update or toggle trigger
  fastify.patch<{ Params: { id: string; triggerId: string }; Body: UpdateAgentTriggerInput }>(
    "/:id/triggers/:triggerId",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const session = requireSession(request);
      const id = z.string().uuid().parse(request.params.id);
      const triggerId = z.string().uuid().parse(request.params.triggerId);

      const [ag] = await db
        .select()
        .from(agent)
        .where(and(eq(agent.id, id), eq(agent.workspaceId, session.workspaceId)));

      if (!ag) throw new AppError(ErrorCode.NOT_FOUND, "Agent not found", 404, traceId);

      const [existingTrigger] = await db
        .select()
        .from(agentTrigger)
        .where(and(eq(agentTrigger.id, triggerId), eq(agentTrigger.agentId, id)));

      if (!existingTrigger) {
        throw new AppError(ErrorCode.NOT_FOUND, "Trigger not found", 404, traceId);
      }

      const body = updateAgentTriggerSchema.parse(request.body);
      if (Object.keys(body).length === 0) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, "At least one trigger field must be updated", 400, traceId);
      }

      const [updated] = await db
        .update(agentTrigger)
        .set({
          ...(body.kind !== undefined ? { kind: body.kind } : {}),
          ...(body.schedule !== undefined ? { schedule: body.schedule } : {}),
          ...(body.eventFilter !== undefined ? { eventFilter: body.eventFilter } : {}),
          ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
        })
        .where(eq(agentTrigger.id, triggerId))
        .returning();

      // Clean up previous repeatable job
      await removeRepeatableTriggerJob(triggerId);

      // Re-register if enabled schedule trigger
      if (updated.kind === "schedule" && updated.schedule && updated.enabled) {
        await triggerQueue.add(
          "dispatch-trigger",
          { triggerId: updated.id },
          { jobId: updated.id, repeat: { pattern: updated.schedule } },
        );
      }

      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.AGENT_TRIGGER_UPDATED,
          resourceType: "agent_trigger",
          resourceId: updated.id,
          traceId,
          payload: { changes: body },
        },
      });

      return reply.send({ trigger: updated, trace_id: traceId });
    },
  );

  // DELETE /agents/:id/triggers/:triggerId — delete trigger
  fastify.delete<{ Params: { id: string; triggerId: string } }>(
    "/:id/triggers/:triggerId",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const session = requireSession(request);
      const id = z.string().uuid().parse(request.params.id);
      const triggerId = z.string().uuid().parse(request.params.triggerId);

      const [ag] = await db
        .select()
        .from(agent)
        .where(and(eq(agent.id, id), eq(agent.workspaceId, session.workspaceId)));

      if (!ag) throw new AppError(ErrorCode.NOT_FOUND, "Agent not found", 404, traceId);

      const [existingTrigger] = await db
        .select()
        .from(agentTrigger)
        .where(and(eq(agentTrigger.id, triggerId), eq(agentTrigger.agentId, id)));

      if (!existingTrigger) {
        throw new AppError(ErrorCode.NOT_FOUND, "Trigger not found", 404, traceId);
      }

      await removeRepeatableTriggerJob(triggerId);
      await db.delete(agentTrigger).where(eq(agentTrigger.id, triggerId));

      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.AGENT_TRIGGER_DELETED,
          resourceType: "agent_trigger",
          resourceId: triggerId,
          traceId,
          payload: { agent_id: id },
        },
      });

      return reply.send({ ok: true, id: triggerId, trace_id: traceId });
    },
  );

  // POST /agents/:id/orchestrate — create an approval-gated multi-agent orchestration run
  fastify.post<{ Params: { id: string } }>("/:id/orchestrate", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = z.object({
      delegate_agent_ids: z.array(z.string().uuid()).min(1).max(10),
      mode: z.enum(["sequential", "parallel"]).default("parallel"),
      task: z.string().min(2).max(5000),
      matter_id: z.string().uuid().optional(),
    }).parse(request.body);

    const [coord] = await db
      .select()
      .from(agent)
      .where(and(eq(agent.id, request.params.id), eq(agent.workspaceId, session.workspaceId)));
    if (!coord) {
      throw new AppError(ErrorCode.NOT_FOUND, "Coordinator agent not found", 404, traceId);
    }

    const [parentRun] = await db
      .insert(run)
      .values({
        workspaceId: session.workspaceId,
        kind: "agent",
        refId: coord.id,
        status: "awaiting_approval",
        delegationDepth: 0,
      })
      .returning();

    const [approvalRow] = await db
      .insert(approval)
      .values({
        runId: parentRun.id,
        action: "agent.orchestrate",
        payload: {
          coordinator_agent_id: coord.id,
          delegate_agent_ids: body.delegate_agent_ids,
          mode: body.mode,
          task: body.task,
          ...(body.matter_id ? { matter_id: body.matter_id } : {}),
        },
        status: "pending",
      })
      .returning();

    return reply.status(202).send({
      run_id: parentRun.id,
      approval_id: approvalRow.id,
      status: "awaiting_approval",
      mode: body.mode,
      delegate_agent_ids: body.delegate_agent_ids,
      trace_id: traceId,
    });
  });

  // POST /agents/runs/:runId/orchestrate/execute — execute an approved multi-agent run
  fastify.post<{ Params: { runId: string } }>("/runs/:runId/orchestrate/execute", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);

    const [parentRun] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, request.params.runId), eq(run.workspaceId, session.workspaceId)));
    if (!parentRun) {
      throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);
    }

    const [gate] = await db
      .select()
      .from(approval)
      .where(and(eq(approval.runId, parentRun.id), eq(approval.action, "agent.orchestrate"), eq(approval.status, "approved")));
    if (!gate) {
      throw new AppError(ErrorCode.CONFLICT, "Multi-agent orchestration requires approval", 409, traceId);
    }

    const payload = gate.payload as {
      coordinator_agent_id: string;
      delegate_agent_ids: string[];
      mode: "sequential" | "parallel";
      task: string;
      matter_id?: string;
    };

    const result = await orchestrateMultiAgentRun({
      db,
      workspaceId: session.workspaceId,
      actorId: session.userId,
      parentRunId: parentRun.id,
      parentAgentId: payload.coordinator_agent_id,
      delegateAgentIds: payload.delegate_agent_ids,
      mode: payload.mode,
      task: payload.task,
      matterId: payload.matter_id,
      traceId,
    });

    await db
      .update(run)
      .set({ status: "completed", cost: result.totalChildCostUsd, finishedAt: new Date() })
      .where(eq(run.id, parentRun.id));

    return reply.send({ ...result, run_id: parentRun.id, trace_id: traceId });
  });

  // GET /agents/runs/:runId/tree — inspect parent run + handoff graph + child runs
  fastify.get<{ Params: { runId: string } }>("/runs/:runId/tree", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);

    const [parentRun] = await db
      .select()
      .from(run)
      .where(and(eq(run.id, request.params.runId), eq(run.workspaceId, session.workspaceId)));
    if (!parentRun) {
      throw new AppError(ErrorCode.NOT_FOUND, "Run not found", 404, traceId);
    }

    const handoffs = await db
      .select()
      .from(agentHandoff)
      .where(and(eq(agentHandoff.parentRunId, parentRun.id), eq(agentHandoff.workspaceId, session.workspaceId)))
      .orderBy(asc(agentHandoff.createdAt));

    const childRuns = await db
      .select()
      .from(run)
      .where(and(eq(run.parentRunId, parentRun.id), eq(run.workspaceId, session.workspaceId)));

    return reply.send({
      run: parentRun,
      handoffs,
      child_runs: childRuns,
      trace_id: traceId,
    });
  });
};
