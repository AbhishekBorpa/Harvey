import { SpendTable } from "@/components/spend-table";
import { StatusPill } from "@/components/status-pill";
import { planPrice, spend, tenants } from "@/lib/fixtures";
import { formatMoney } from "@/lib/format";

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="ad-tile">
      <div className="ad-tile-label">{label}</div>
      <div className="ad-tile-value">{value}</div>
      <div className="ad-tile-note">{note}</div>
    </div>
  );
}

export default function UsagePage() {
  const mrr = tenants.reduce((sum, tenant) => sum + planPrice[tenant.plan], 0);
  const cost = spend.reduce((sum, row) => sum + row.spent, 0);
  const seats = tenants.reduce((sum, tenant) => sum + tenant.seatsUsed, 0);
  const margin = Math.round(((mrr - cost) / mrr) * 100);

  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Usage &amp; cost</h1>
          <p className="ad-subtitle">
            Usage is the source of truth for invoices. Forecasts compare each
            tenant&apos;s 30-day projection with its cap.
          </p>
        </div>
      </div>

      <div className="ad-tiles">
        <Tile label="MRR" value={formatMoney(mrr)} note="current subscriptions" />
        <Tile label="Model cost (30d)" value={formatMoney(cost)} note="across all tenants" />
        <Tile label="Gross margin" value={`${margin}%`} note="MRR less model cost" />
        <Tile label="Cost / active user" value={formatMoney(Math.round(cost / seats))} note="30-day average" />
        <Tile label="Over 90% of cap" value={String(spend.filter((row) => row.cap && row.spent / row.cap > 0.9).length)} note="alert before they hit it" />
        <Tile label="Anomalies" value="1" note="spend tripled in a day" />
      </div>

      <div className="ad-kv-card ad-alert-card mt-24">
        <div className="flex items-center justify-between gap-12">
          <div>
            <div className="flex items-center gap-8">
              <StatusPill label="Anomaly" tone="red" />
              <span className="text-[12.5px] font-medium text-ink">Northgate Capital</span>
            </div>
            <p className="mt-8 text-[12.5px] text-ink2">
              Model spend tripled against the 30-day baseline; one workflow now
              costs 10× per run. No document content was read to produce this signal.
            </p>
          </div>
          <span className="ad-code text-[11px] text-meta">AN-2026-119</span>
        </div>
      </div>

      <h2 className="ad-section-head">Spend by tenant</h2>
      <SpendTable />
    </main>
  );
}
