import crypto from "node:crypto";
import { and, eq, gte, sql } from "drizzle-orm";
import { run, workspaceSpendCap } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { logger } from "@harvey/shared";

export class SpendCapExceededError extends Error {
  readonly statusCode = 429;
  constructor(
    public readonly period: string,
    public readonly limitUsd: number,
    public readonly currentSpendUsd: number,
  ) {
    super(`Workspace ${period} AI spend cap ($${limitUsd.toFixed(2)}) reached (current: $${currentSpendUsd.toFixed(4)})`);
    this.name = "SpendCapExceededError";
  }
}

export interface SpendSummary {
  dailySpendUsd: number;
  monthlySpendUsd: number;
  caps: Array<{
    id: string;
    period: "daily" | "monthly";
    limitUsd: number;
    action: "warn" | "stop";
    enabled: boolean;
  }>;
}

export async function getWorkspaceSpendSummary(db: DbClient, workspaceId: string): Promise<SpendSummary> {
  const now = new Date();
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [dailyRow] = await db
    .select({ total: sql<number>`coalesce(sum(${run.cost}), 0)::float` })
    .from(run)
    .where(and(eq(run.workspaceId, workspaceId), gte(run.startedAt, startOfDay)));

  const [monthlyRow] = await db
    .select({ total: sql<number>`coalesce(sum(${run.cost}), 0)::float` })
    .from(run)
    .where(and(eq(run.workspaceId, workspaceId), gte(run.startedAt, startOfMonth)));

  const capRows = await db
    .select()
    .from(workspaceSpendCap)
    .where(eq(workspaceSpendCap.workspaceId, workspaceId));

  return {
    dailySpendUsd: Number((dailyRow?.total ?? 0).toFixed(6)),
    monthlySpendUsd: Number((monthlyRow?.total ?? 0).toFixed(6)),
    caps: capRows.map((c) => ({
      id: c.id,
      period: c.period === "daily" ? "daily" : "monthly",
      limitUsd: Number(c.limitUsd),
      action: c.action === "stop" ? "stop" : "warn",
      enabled: c.enabled,
    })),
  };
}

export async function checkWorkspaceSpendCap(params: {
  db: DbClient;
  workspaceId: string;
  actorId?: string;
  traceId?: string;
  additionalSpendUsd?: number;
}): Promise<{ allowed: boolean; warnings: string[] }> {
  const summary = await getWorkspaceSpendSummary(params.db, params.workspaceId);
  const extra = params.additionalSpendUsd ?? 0;
  const warnings: string[] = [];
  const traceId = params.traceId ?? crypto.randomUUID();

  for (const cap of summary.caps) {
    if (!cap.enabled || !Number.isFinite(cap.limitUsd) || cap.limitUsd <= 0) continue;
    const current = (cap.period === "daily" ? summary.dailySpendUsd : summary.monthlySpendUsd) + extra;
    if (current < cap.limitUsd) continue;

    if (cap.action === "stop") {
      await audit({
        db: params.db,
        logger,
        event: {
          workspaceId: params.workspaceId,
          actorId: params.actorId,
          action: AuditAction.AI_SPEND_CAP_BLOCKED,
          resourceType: "workspace_spend_cap",
          resourceId: cap.id,
          traceId,
          payload: { period: cap.period, limit_usd: cap.limitUsd, current_spend_usd: current },
        },
      });
      throw new SpendCapExceededError(cap.period, cap.limitUsd, current);
    }

    await audit({
      db: params.db,
      logger,
      event: {
        workspaceId: params.workspaceId,
        actorId: params.actorId,
        action: AuditAction.AI_SPEND_WARNING,
        resourceType: "workspace_spend_cap",
        resourceId: cap.id,
        traceId,
        payload: { period: cap.period, limit_usd: cap.limitUsd, current_spend_usd: current },
      },
    });
    warnings.push(`Workspace ${cap.period} AI spend ($${current.toFixed(4)}) exceeded warning threshold ($${cap.limitUsd.toFixed(2)})`);
  }

  return { allowed: true, warnings };
}
