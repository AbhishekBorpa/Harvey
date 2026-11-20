import Link from "next/link";
import { StatusPill } from "@/components/status-pill";
import { adminAudit, planPrice, tenants } from "@/lib/fixtures";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format";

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

export default function OverviewPage() {
  const seats = tenants.reduce((sum, tenant) => sum + tenant.seatsUsed, 0);
  const mrr = tenants.reduce((sum, tenant) => sum + planPrice[tenant.plan], 0);
  const modelCost = tenants.reduce((sum, tenant) => sum + tenant.spend30dUsd, 0);

  const attention = [
    { name: "Northgate Capital", reason: "94% of monthly spend cap", tone: "red" as const },
    { name: "Alderney Health", reason: "Suspended — security review", tone: "red" as const },
    { name: "Marlowe & Finch", reason: "Domain verification incomplete", tone: "amber" as const },
  ];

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
        <Tile label="Tenants" value={String(tenants.length)} note="1 trial · 1 suspended" />
        <Tile label="Seats" value={formatNumber(seats)} note="of 1,865 licensed" />
        <Tile label="MRR" value={formatMoney(mrr)} note="across active tenants" />
        <Tile label="Model cost (30d)" value={formatMoney(modelCost)} note={`${Math.round((modelCost / mrr) * 100)}% of MRR`} />
        <Tile label="Incidents" value="1" note="INC-204 · monitoring" />
        <Tile label="Eval health" value="Passing" note="last release · 4 areas" />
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
                {adminAudit.slice(0, 5).map((event) => (
                  <tr className="ad-tr" key={event.id}>
                    <td className="ad-td"><span className="ad-identity">{event.action}</span><div className="ad-meta-line">{event.target}</div></td>
                    <td className="ad-td">{event.actor}</td>
                    <td className="ad-td">{event.reason}</td>
                    <td className="ad-td">{formatDateTime(event.createdAt)}</td>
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
