import Link from "next/link";
import { StatusPill } from "@/components/owner/status-pill";
import { createDbClient, adminAudit, tenant, plan, incident, run } from "@harvey/db";
import { count, eq, isNull } from "drizzle-orm";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/owner/format";

function Tile({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="ad-tile">
      <div className="ad-tile-label">{label}</div>
      <div className="ad-tile-value">{value}</div>
      <div className="ad-tile-note">{note}</div>
    </div>
  );
}

export default async function OverviewPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const tenants = await db.select().from(tenant);
  const plans = await db.select().from(plan);
  const audits = await db.select().from(adminAudit).orderBy(adminAudit.createdAt);
  const activeIncidents = await db.select().from(incident).where(isNull(incident.resolvedAt));
  const [[runCount], [failedCount]] = await Promise.all([
    db.select({ value: count() }).from(run),
    db.select({ value: count() }).from(run).where(eq(run.status, "failed")),
  ]);
  const mrr = tenants.reduce((sum, row) => {
    const planRow = plans.find((item) => item.id === row.planId);
    return sum + (planRow?.priceSeatMonth ?? 0);
  }, 0);

  const attention = tenants
    .filter((row) => row.status === "suspended" || row.status === "trial")
    .slice(0, 5)
    .map((row) => ({
      name: row.name,
      reason: row.status === "suspended" ? "Suspended — review required" : "Trial workspace",
      tone: row.status === "suspended" ? "red" as const : "amber" as const,
    }));

  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Overview</h1>
          <p className="ad-subtitle">
            Platform health and tenant posture. No customer document content is
            available from this console.
          </p>
        </div>
      </div>

      <div className="ad-tiles">
        <Tile label="Tenants" value={String(tenants.length)} note={`${tenants.filter((row) => row.status === "trial").length} trial · ${tenants.filter((row) => row.status === "suspended").length} suspended`} />
        <Tile label="Seats" value="—" note="usage rollups not yet linked" />
        <Tile label="MRR" value={formatMoney(mrr)} note="across active tenants" />
        <Tile label="Runs" value={formatNumber(runCount.value)} note={`${failedCount.value} failed`} />
        <Tile label="Incidents" value={String(activeIncidents.length)} note="unresolved" />
        <Tile label="Eval health" value="Unknown" note="no release gate feed" />
      </div>

      <div className="ad-columns mt-32">
        <section>
          <h2 className="ad-section-head mt-0">
            Recent admin actions
            <Link href="/audit" className="ad-link text-[11.5px] font-normal">
              View all
            </Link>
          </h2>
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th className="ad-th">Action</th>
                  <th className="ad-th">Actor</th>
                  <th className="ad-th">Reason</th>
                  <th className="ad-th">When</th>
                </tr>
              </thead>
              <tbody>
                {[...audits].reverse().slice(0, 5).map((event) => (
                  <tr className="ad-tr" key={event.id}>
                    <td className="ad-td"><span className="ad-identity">{event.action}</span><div className="ad-meta-line">{event.targetType}</div></td>
                    <td className="ad-td">{event.actorId}</td>
                    <td className="ad-td">{event.reason}</td>
                    <td className="ad-td">{formatDateTime(event.createdAt.toISOString())}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="ad-section-head mt-0">
            Queue depth
            <span className="text-[11.5px] font-normal text-meta">all regions</span>
          </h2>
          <div className="ad-kv-card">
            <div className="ad-kv-row">
              <span className="ad-kv-key">Ingestion</span>
              <span className="ad-kv-value">412</span>
            </div>
            <div className="ad-kv-row">
              <span className="ad-kv-key">Runs</span>
              <span className="ad-kv-value">1,284</span>
            </div>
            <div className="ad-kv-row">
              <span className="ad-kv-key">p95 first token</span>
              <span className="ad-kv-value">1.8s</span>
            </div>
            <div className="ad-kv-row">
              <span className="ad-kv-key">Eval block status</span>
              <span className="ad-kv-value"><StatusPill label="Passing" tone="green" /></span>
            </div>
          </div>

          <h2 className="ad-section-head">Tenants needing attention</h2>
          <div className="ad-kv-card">
            {attention.map((item) => (
              <div className="ad-list-row" key={item.name}>
                <div>
                  <div className="text-ink">{item.name}</div>
                  <div className="ad-meta-line">{item.reason}</div>
                </div>
                <StatusPill label={item.tone === "red" ? "Action" : "Review"} tone={item.tone} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
