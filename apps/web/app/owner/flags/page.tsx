import { FlagsTable } from "@/components/owner/flags-table";
import { createDbClient, featureFlag } from "@harvey/db";
import { asc } from "drizzle-orm";
import type { FeatureFlag as FeatureFlagType } from "@/lib/owner/types";

export default async function FlagsPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const rows = await db.select().from(featureFlag).orderBy(asc(featureFlag.createdAt));
  const initialRows: FeatureFlagType[] = rows.map((row) => ({
    id: row.id,
    key: row.key,
    scope: row.scope as FeatureFlagType["scope"],
    scopeRef: row.scopeRef ?? "all",
    enabled: row.enabled,
    rollout: row.rollout,
    owner: row.owner ?? "ops@harvey",
    expiresAt: row.expiresAt?.toISOString().slice(0, 10) ?? "2099-12-31",
    description: "",
  }));
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Feature flags</h1>
          <p className="ad-subtitle">
            Global, per-plan and per-tenant flags with rollout, an owner and an
            expiry. Kill switches take effect at runtime.
          </p>
        </div>
      </div>
      <FlagsTable initialRows={initialRows} />
    </main>
  );
}
