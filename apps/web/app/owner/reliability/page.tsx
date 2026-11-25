import { ReliabilityPanel } from "@/components/owner/reliability-panel";
import { StatusPill } from "@/components/owner/status-pill";
import { createDbClient, incident, run } from "@harvey/db";
import { count, eq, isNull } from "drizzle-orm";
import type { FailedRun } from "@/lib/owner/types";

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="ad-tile">
      <div className="ad-tile-label">{label}</div>
      <div className="ad-tile-value">{value}</div>
      <div className="ad-tile-note">{note}</div>
    </div>
  );
}

export default async function ReliabilityPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const activeIncidents = await db.select().from(incident).where(isNull(incident.resolvedAt));
  const failedRuns = await db.select({ value: count() }).from(run).where(eq(run.status, "failed"));
  const totalRuns = await db.select({ value: count() }).from(run);
  const failedRows = await db.select().from(run).where(eq(run.status, "failed")).limit(50);
  const initialFailedRuns: FailedRun[] = failedRows.map((row) => ({
    id: row.id,
    tenant: row.workspaceId,
    kind: row.kind,
    name: row.refId,
    failedAt: row.startedAt.toISOString(),
    error: row.error ?? "RUN_FAILED",
    retriable: true,
  }));
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Reliability</h1>
          <p className="ad-subtitle">
            Live metrics across tenants and regions, failed runs, and incident
            controls. Error samples never include document content.
          </p>
        </div>
        <StatusPill label={`${activeIncidents.length} active incident${activeIncidents.length === 1 ? "" : "s"}`} tone={activeIncidents.length ? "red" : "green"} />
      </div>

      <div className="ad-tiles">
        <Metric label="Failed runs" value={String(failedRuns[0]?.value ?? 0)} note="all workspaces" />
        <Metric label="Total runs" value={String(totalRuns[0]?.value ?? 0)} note="all workspaces" />
        <Metric label="Active incidents" value={String(activeIncidents.length)} note="unresolved" />
        <Metric label="Critical incidents" value={String(activeIncidents.filter((row) => row.severity === "critical").length)} note="open + mitigated" />
      </div>

      <div className="mt-32">
        <ReliabilityPanel initialFailedRuns={initialFailedRuns} />
      </div>
    </main>
  );
}
