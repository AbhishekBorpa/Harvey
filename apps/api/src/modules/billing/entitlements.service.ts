import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { entitlement, plan, workspaceSubscription } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { logger } from "@harvey/shared";

export class EntitlementBlockedError extends Error {
  readonly statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = "EntitlementBlockedError";
  }
}

export const DEFAULT_TRIAL_ENTITLEMENTS: Record<string, string> = {
  assistant: "true",
  vault: "true",
  workflows: "true",
  agents: "true",
  legal_research: "true",
};

export interface WorkspaceEntitlementSummary {
  status: string;
  planName: string;
  seatLimit: number;
  stripeCustomerId: string | null;
  currentPeriodEnd: string | null;
  entitlements: Record<string, string>;
}

export async function getWorkspaceEntitlements(
  db: DbClient,
  workspaceId: string,
): Promise<WorkspaceEntitlementSummary> {
  const [sub] = await db
    .select()
    .from(workspaceSubscription)
    .where(eq(workspaceSubscription.workspaceId, workspaceId));

  if (!sub) {
    return {
      status: "trialing",
      planName: "Trial",
      seatLimit: 10,
      stripeCustomerId: null,
      currentPeriodEnd: null,
      entitlements: { ...DEFAULT_TRIAL_ENTITLEMENTS },
    };
  }

  let planName = "Custom";
  const entMap: Record<string, string> = { ...DEFAULT_TRIAL_ENTITLEMENTS };

  if (sub.planId) {
    const [p] = await db.select().from(plan).where(eq(plan.id, sub.planId));
    if (p) planName = p.name;
    const entRows = await db.select().from(entitlement).where(eq(entitlement.planId, sub.planId));
    for (const row of entRows) {
      entMap[row.key] = row.value;
    }
  }

  return {
    status: sub.status,
    planName,
    seatLimit: sub.seatLimit,
    stripeCustomerId: sub.stripeCustomerId,
    currentPeriodEnd: sub.currentPeriodEnd ? sub.currentPeriodEnd.toISOString() : null,
    entitlements: entMap,
  };
}

export async function requireEntitlement(params: {
  db: DbClient;
  workspaceId: string;
  featureKey: string;
  actorId?: string;
  traceId?: string;
}): Promise<WorkspaceEntitlementSummary> {
  const summary = await getWorkspaceEntitlements(params.db, params.workspaceId);
  const traceId = params.traceId ?? crypto.randomUUID();

  if (summary.status === "cancelled" || summary.status === "past_due") {
    await audit({
      db: params.db,
      logger,
      event: {
        workspaceId: params.workspaceId,
        actorId: params.actorId,
        action: AuditAction.BILLING_ENTITLEMENT_BLOCKED,
        resourceType: "workspace_subscription",
        traceId,
        payload: { feature_key: params.featureKey, status: summary.status },
      },
    });
    throw new EntitlementBlockedError(`Workspace subscription is ${summary.status}; access to "${params.featureKey}" is blocked`);
  }

  if (summary.entitlements[params.featureKey] === "false") {
    await audit({
      db: params.db,
      logger,
      event: {
        workspaceId: params.workspaceId,
        actorId: params.actorId,
        action: AuditAction.BILLING_ENTITLEMENT_BLOCKED,
        resourceType: "entitlement",
        traceId,
        payload: { feature_key: params.featureKey, plan: summary.planName },
      },
    });
    throw new EntitlementBlockedError(`Feature "${params.featureKey}" is not enabled on the ${summary.planName} plan`);
  }

  return summary;
}
