import { and, eq, isNotNull, ne } from "drizzle-orm";
import type { Queue } from "bullmq";
import { agent, agentTrigger, approval, run } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { logger } from "@harvey/shared";

export interface ScheduleTriggerInput {
  id: string;
  schedule: string;
}

export interface DispatchTriggerInput {
  triggerId: string;
}

export interface DispatchEventInput {
  name: string;
  workspaceId: string;
  payload?: Record<string, unknown>;
}

/**
 * Register a repeatable cron job for an active schedule trigger in BullMQ.
 */
export async function scheduleTriggerJob(queue: Queue, trigger: ScheduleTriggerInput): Promise<void> {
  // First clean up any existing repeatable job with this trigger id
  await removeTriggerJob(queue, trigger.id);

  await queue.add(
    "dispatch-trigger",
    { triggerId: trigger.id },
    {
      jobId: trigger.id,
      repeat: { pattern: trigger.schedule },
    },
  );
  logger.info({ triggerId: trigger.id, schedule: trigger.schedule }, "trigger-scheduler: registered repeatable job");
}

/**
 * Remove repeatable cron job(s) for a trigger from BullMQ.
 */
export async function removeTriggerJob(queue: Queue, triggerId: string): Promise<void> {
  const repeatableJobs = await queue.getRepeatableJobs();
  for (const job of repeatableJobs) {
    if (job.id === triggerId || job.key.includes(triggerId)) {
      await queue.removeRepeatableByKey(job.key);
      logger.info({ triggerId, key: job.key }, "trigger-scheduler: removed repeatable job");
    }
  }
}

/**
 * Sync all active, enabled schedule triggers from PostgreSQL into BullMQ at worker startup.
 */
export async function syncActiveTriggers(db: DbClient, queue: Queue): Promise<number> {
  const activeTriggers = await db
    .select({
      id: agentTrigger.id,
      schedule: agentTrigger.schedule,
    })
    .from(agentTrigger)
    .innerJoin(agent, eq(agentTrigger.agentId, agent.id))
    .where(
      and(
        eq(agentTrigger.enabled, true),
        eq(agentTrigger.kind, "schedule"),
        isNotNull(agentTrigger.schedule),
        ne(agent.status, "archived"),
      ),
    );

  const activeIds = new Set(activeTriggers.map((t) => t.id));
  const existingJobs = await queue.getRepeatableJobs();
  for (const job of existingJobs) {
    const id = job.id ?? "";
    if (id && !activeIds.has(id)) {
      await queue.removeRepeatableByKey(job.key);
      logger.info({ triggerId: id, key: job.key }, "trigger-scheduler: pruned inactive repeatable job");
    }
  }

  for (const trig of activeTriggers) {
    if (trig.schedule) {
      await scheduleTriggerJob(queue, { id: trig.id, schedule: trig.schedule });
    }
  }

  logger.info({ count: activeTriggers.length }, "trigger-scheduler: synced active triggers to BullMQ");
  return activeTriggers.length;
}

/**
 * Process a fired trigger: validates agent status and creates an awaiting-approval run.
 */
export async function dispatchTrigger(
  db: DbClient,
  jobData: DispatchTriggerInput,
): Promise<{ runId: string; approvalId: string } | null> {
  const [trigger] = await db
    .select()
    .from(agentTrigger)
    .where(eq(agentTrigger.id, jobData.triggerId));

  if (!trigger || !trigger.enabled) {
    logger.warn({ triggerId: jobData.triggerId }, "trigger-scheduler: trigger not found or disabled");
    return null;
  }

  const [ag] = await db
    .select()
    .from(agent)
    .where(and(eq(agent.id, trigger.agentId), ne(agent.status, "archived")));

  if (!ag) {
    logger.warn({ agentId: trigger.agentId, triggerId: trigger.id }, "trigger-scheduler: agent not found or archived");
    // Automatically disable trigger so it stops firing
    await db.update(agentTrigger).set({ enabled: false }).where(eq(agentTrigger.id, trigger.id));
    return null;
  }

  // Create run awaiting human approval
  const [r] = await db
    .insert(run)
    .values({
      workspaceId: ag.workspaceId,
      kind: "agent",
      refId: ag.id,
      status: "awaiting_approval",
    })
    .returning();

  const [gate] = await db
    .insert(approval)
    .values({
      runId: r.id,
      action: "execute_agent",
      payload: {
        agent_id: ag.id,
        name: ag.name,
        trigger_id: trigger.id,
        trigger_kind: trigger.kind,
        schedule: trigger.schedule,
        triggered_at: new Date().toISOString(),
      },
      status: "pending",
    })
    .returning();

  await audit({
    db,
    logger,
    event: {
      workspaceId: ag.workspaceId,
      actorId: ag.ownerId,
      action: AuditAction.JOB_ENQUEUED,
      resourceType: "approval",
      resourceId: gate.id,
      traceId: crypto.randomUUID(),
      payload: {
        run_id: r.id,
        agent_id: ag.id,
        trigger_id: trigger.id,
        trigger_kind: trigger.kind,
        status: "awaiting_approval",
      },
    },
  });

  logger.info({ runId: r.id, approvalId: gate.id, agentId: ag.id }, "trigger-scheduler: created scheduled run awaiting approval");
  return { runId: r.id, approvalId: gate.id };
}

/**
 * Dispatch event-driven agent triggers matching a workspace event (e.g. document.ingested).
 */
export async function dispatchEventTriggers(
  db: DbClient,
  event: DispatchEventInput,
): Promise<Array<{ runId: string; approvalId: string }>> {
  const matchingTriggers = await db
    .select({
      trigger: agentTrigger,
      agent: agent,
    })
    .from(agentTrigger)
    .innerJoin(agent, eq(agentTrigger.agentId, agent.id))
    .where(
      and(
        eq(agent.workspaceId, event.workspaceId),
        eq(agentTrigger.enabled, true),
        eq(agentTrigger.kind, "event"),
        ne(agent.status, "archived"),
      ),
    );

  const results: Array<{ runId: string; approvalId: string }> = [];

  for (const { trigger, agent: ag } of matchingTriggers) {
    const filter = trigger.eventFilter as Record<string, unknown> | null;
    // If an event filter specifies an "event", verify match
    if (filter && typeof filter["event"] === "string" && filter["event"] !== event.name) {
      continue;
    }

    const [r] = await db
      .insert(run)
      .values({
        workspaceId: ag.workspaceId,
        kind: "agent",
        refId: ag.id,
        status: "awaiting_approval",
      })
      .returning();

    const [gate] = await db
      .insert(approval)
      .values({
        runId: r.id,
        action: "execute_agent",
        payload: {
          agent_id: ag.id,
          name: ag.name,
          trigger_id: trigger.id,
          trigger_kind: "event",
          event_name: event.name,
          event_payload: event.payload ?? {},
          triggered_at: new Date().toISOString(),
        },
        status: "pending",
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: ag.workspaceId,
        actorId: ag.ownerId,
        action: AuditAction.JOB_ENQUEUED,
        resourceType: "approval",
        resourceId: gate.id,
        traceId: crypto.randomUUID(),
        payload: {
          run_id: r.id,
          agent_id: ag.id,
          event_name: event.name,
          status: "awaiting_approval",
        },
      },
    });

    results.push({ runId: r.id, approvalId: gate.id });
  }

  return results;
}
