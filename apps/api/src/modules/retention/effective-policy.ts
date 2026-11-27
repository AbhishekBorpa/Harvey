import { and, eq, or } from "drizzle-orm";
import { retentionPolicy } from "@harvey/db";
import type { DbClient } from "@harvey/db";

export interface EffectiveRetention {
  retentionDays: number;
  litigationHold: boolean;
  source: "workspace" | "matter" | "client_matter" | "default";
  policyId: string | null;
}

// No policy configured => no mandatory retention window (deletion allowed).
// A saved policy supplies the actual retention period.
const DEFAULT_RETENTION_DAYS = 0;

/** Resolve the most-specific retention policy for a document.
 *  Precedence: client_matter > matter > workspace > built-in default.
 *  Fail closed on DB errors: returns the conservative built-in default. */
export async function resolveEffectiveRetention(
  db: DbClient,
  workspaceId: string,
  matterId?: string | null,
  clientMatterId?: string | null,
): Promise<EffectiveRetention> {
  const fallback: EffectiveRetention = {
    retentionDays: DEFAULT_RETENTION_DAYS,
    litigationHold: false,
    source: "default",
    policyId: null,
  };
  try {
    const rows = await db.select().from(retentionPolicy).where(and(
      eq(retentionPolicy.workspaceId, workspaceId),
      or(
        eq(retentionPolicy.scopeType, "workspace"),
        matterId ? and(eq(retentionPolicy.scopeType, "matter"), eq(retentionPolicy.scopeId, matterId)) : undefined,
        clientMatterId ? and(eq(retentionPolicy.scopeType, "client_matter"), eq(retentionPolicy.scopeId, clientMatterId)) : undefined,
      )!,
    ));

    const pick = (scope: EffectiveRetention["source"]) =>
      rows.find((r) => (scope === "workspace" && r.scopeType === "workspace")
        || (scope === "matter" && r.scopeType === "matter" && r.scopeId === matterId)
        || (scope === "client_matter" && r.scopeType === "client_matter" && r.scopeId === clientMatterId));

    const cm = clientMatterId ? pick("client_matter") : undefined;
    const m = matterId ? pick("matter") : undefined;
    const ws = pick("workspace");
    const chosen = cm ?? m ?? ws;
    if (!chosen) return fallback;
    return {
      retentionDays: chosen.retentionDays,
      litigationHold: chosen.litigationHold,
      source: chosen.scopeType as EffectiveRetention["source"],
      policyId: chosen.id,
    };
  } catch {
    return fallback;
  }
}
