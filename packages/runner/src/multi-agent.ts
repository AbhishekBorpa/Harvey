import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { agent, agentHandoff, approval, run, runStep } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { checkWorkspaceSpendCap } from "./spend-cap";
import { executeRun } from "./index";

export const MAX_DELEGATION_DEPTH = 3;

export class DelegationDepthError extends Error {
  readonly statusCode = 422;
  constructor(depth: number) {
    super(`Maximum multi-agent delegation depth (${MAX_DELEGATION_DEPTH}) exceeded at depth ${depth}`);
    this.name = "DelegationDepthError";
  }
}

export interface DelegationResult {
  handoffId: string;
  childRunId: string;
  toAgentId: string;
  status: string;
  costUsd: number;
  outputText: string | null;
}

export async function delegateToAgent(params: {
  db: DbClient;
  workspaceId: string;
  actorId: string;
  parentRunId: string;
  fromAgentId: string;
  toAgentId: string;
  task: string;
  matterId?: string;
  sharedContext?: Record<string, unknown>;
  traceId?: string;
  executeChildRun?: (db: DbClient, childRunId: string) => Promise<void>;
}): Promise<DelegationResult> {
  const traceId = params.traceId ?? crypto.randomUUID();

  const [parentRun] = await params.db
    .select()
    .from(run)
    .where(and(eq(run.id, params.parentRunId), eq(run.workspaceId, params.workspaceId)));
  if (!parentRun) {
    throw new AppError(ErrorCode.NOT_FOUND, "Parent run not found", 404, traceId);
  }

  const nextDepth = (parentRun.delegationDepth ?? 0) + 1;
  if (nextDepth > MAX_DELEGATION_DEPTH) {
    throw new DelegationDepthError(nextDepth);
  }

  const [targetAgent] = await params.db
    .select()
    .from(agent)
    .where(and(eq(agent.id, params.toAgentId), eq(agent.workspaceId, params.workspaceId)));
  if (!targetAgent) {
    throw new AppError(ErrorCode.NOT_FOUND, "Target specialist agent not found", 404, traceId);
  }

  await checkWorkspaceSpendCap({
    db: params.db,
    workspaceId: params.workspaceId,
    actorId: params.actorId,
    traceId,
  });

  const [childRun] = await params.db
    .insert(run)
    .values({
      workspaceId: params.workspaceId,
      kind: "agent",
      refId: params.toAgentId,
      status: "pending",
      parentRunId: params.parentRunId,
      delegationDepth: nextDepth,
    })
    .returning();

  // Inherit initial run approval from the invoking user; mutating tools inside
  // the child agent still pause for their own human approval gate.
  await params.db.insert(approval).values({
    runId: childRun.id,
    action: "agent.run",
    payload: {
      ...(params.matterId ? { matter_id: params.matterId } : {}),
      input: params.task,
      delegated_from: params.fromAgentId,
      shared_context: params.sharedContext ?? {},
    },
    status: "approved",
    decidedBy: params.actorId,
    decidedAt: new Date(),
  });

  const [handoff] = await params.db
    .insert(agentHandoff)
    .values({
      workspaceId: params.workspaceId,
      parentRunId: params.parentRunId,
      childRunId: childRun.id,
      fromAgentId: params.fromAgentId,
      toAgentId: params.toAgentId,
      task: params.task,
      sharedContext: params.sharedContext ?? {},
      status: "pending",
    })
    .returning();

  await audit({
    db: params.db,
    logger,
    event: {
      workspaceId: params.workspaceId,
      actorId: params.actorId,
      action: AuditAction.AGENT_DELEGATED,
      resourceType: "agent_handoff",
      resourceId: handoff.id,
      traceId,
      payload: {
        parent_run_id: params.parentRunId,
        child_run_id: childRun.id,
        from_agent_id: params.fromAgentId,
        to_agent_id: params.toAgentId,
        depth: nextDepth,
      },
    },
  });

  const runnerFn = params.executeChildRun ?? ((dbClient, id) => executeRun(dbClient, id));

  try {
    await runnerFn(params.db, childRun.id);

    const [finishedChild] = await params.db.select().from(run).where(eq(run.id, childRun.id));
    const [lastStep] = await params.db
      .select()
      .from(runStep)
      .where(eq(runStep.runId, childRun.id))
      .orderBy(desc(runStep.ord))
      .limit(1);

    const outputText =
      typeof (lastStep?.output as { text?: string } | null)?.text === "string"
        ? (lastStep!.output as { text: string }).text
        : null;
    const costUsd = Number(finishedChild?.cost ?? 0);

    await params.db
      .update(agentHandoff)
      .set({ status: "completed", updatedAt: new Date() })
      .where(eq(agentHandoff.id, handoff.id));

    await audit({
      db: params.db,
      logger,
      event: {
        workspaceId: params.workspaceId,
        actorId: params.actorId,
        action: AuditAction.AGENT_HANDOFF_COMPLETED,
        resourceType: "agent_handoff",
        resourceId: handoff.id,
        traceId,
        payload: { child_run_id: childRun.id, status: finishedChild?.status ?? "completed", cost_usd: costUsd },
      },
    });

    return {
      handoffId: handoff.id,
      childRunId: childRun.id,
      toAgentId: params.toAgentId,
      status: finishedChild?.status ?? "completed",
      costUsd,
      outputText,
    };
  } catch (err) {
    await params.db
      .update(agentHandoff)
      .set({ status: "failed", updatedAt: new Date() })
      .where(eq(agentHandoff.id, handoff.id));

    await audit({
      db: params.db,
      logger,
      event: {
        workspaceId: params.workspaceId,
        actorId: params.actorId,
        action: AuditAction.AGENT_HANDOFF_FAILED,
        resourceType: "agent_handoff",
        resourceId: handoff.id,
        traceId,
        payload: { child_run_id: childRun.id, error: err instanceof Error ? err.message : String(err) },
      },
    }).catch(() => undefined);

    throw err;
  }
}

export async function orchestrateMultiAgentRun(params: {
  db: DbClient;
  workspaceId: string;
  actorId: string;
  parentRunId: string;
  parentAgentId: string;
  delegateAgentIds: string[];
  mode: "sequential" | "parallel";
  task: string;
  matterId?: string;
  traceId?: string;
  executeChildRun?: (db: DbClient, childRunId: string) => Promise<void>;
}) {
  if (params.mode === "parallel") {
    const handoffs = await Promise.all(
      params.delegateAgentIds.map((agentId) =>
        delegateToAgent({
          db: params.db,
          workspaceId: params.workspaceId,
          actorId: params.actorId,
          parentRunId: params.parentRunId,
          fromAgentId: params.parentAgentId,
          toAgentId: agentId,
          task: params.task,
          matterId: params.matterId,
          traceId: params.traceId,
          executeChildRun: params.executeChildRun,
        }),
      ),
    );
    const totalChildCostUsd = Number(handoffs.reduce((sum, h) => sum + h.costUsd, 0).toFixed(6));
    return { mode: params.mode, handoffs, totalChildCostUsd };
  }

  const handoffs: DelegationResult[] = [];
  let priorOutput: string | null = null;

  for (const agentId of params.delegateAgentIds) {
    const res = await delegateToAgent({
      db: params.db,
      workspaceId: params.workspaceId,
      actorId: params.actorId,
      parentRunId: params.parentRunId,
      fromAgentId: params.parentAgentId,
      toAgentId: agentId,
      task: priorOutput ? `${params.task}\n\nPrior specialist findings:\n${priorOutput}` : params.task,
      matterId: params.matterId,
      sharedContext: priorOutput ? { priorOutput } : {},
      traceId: params.traceId,
      executeChildRun: params.executeChildRun,
    });
    handoffs.push(res);
    if (res.outputText) priorOutput = res.outputText;
  }

  const totalChildCostUsd = Number(handoffs.reduce((sum, h) => sum + h.costUsd, 0).toFixed(6));
  return { mode: params.mode, handoffs, totalChildCostUsd };
}
