import { ReleaseGating } from "@/components/owner/release-gating";
import { createDbClient, releaseGate } from "@harvey/db";
import { asc } from "drizzle-orm";
import type { ReleaseRow } from "@/lib/owner/types";

export default async function ReleaseGatingPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const rows = await db.select().from(releaseGate).orderBy(asc(releaseGate.updatedAt));
  const initialRows: ReleaseRow[] = rows.map((row) => ({
    id: row.id,
    version: row.version,
    channel: row.channel,
    status: row.status as ReleaseRow["status"],
    rollout: row.rollout,
    heldFor: Array.isArray(row.heldFor) ? row.heldFor as ReleaseRow["heldFor"] : [],
    updatedAt: row.updatedAt.toISOString(),
    notes: row.notes ?? "",
  }));
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Release gating</h1>
          <p className="ad-subtitle">
            Hold a release back for specific tenants or regions. Gated releases
            stay out of those tenants regardless of rollout.
          </p>
        </div>
      </div>
      <ReleaseGating initialRows={initialRows} />
    </main>
  );
}
