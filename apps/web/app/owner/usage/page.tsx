import { SpendTable } from "@/components/owner/spend-table";
import { createDbClient, plan, spendCap, tenant, usageRollup } from "@harvey/db";
import { eq } from "drizzle-orm";
import { formatMoney } from "@/lib/owner/format";
import type { PlanName, SpendRow } from "@/lib/owner/types";

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="ad-tile">
      <div className="ad-tile-label">{label}</div>
      <div className="ad-tile-value">{value}</div>
      <div className="ad-tile-note">{note}</div>
    </div>
  );
}

export default async function UsagePage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const tenants = await db.select().from(tenant).leftJoin(plan, eq(tenant.planId, plan.id));
  const rollups = await db.select().from(usageRollup);
  const caps = await db.select().from(spendCap).innerJoin(tenant, eq(spendCap.tenantId, tenant.id));
  const cost = rollups
    .filter((row) => row.kind === "model_cost")
    .reduce((sum, row) => sum + Number(row.costUsd), 0);
  const mrr = tenants.reduce((sum, row) => sum + (row.plan?.priceSeatMonth ?? 0), 0);
  const margin = mrr > 0 ? Math.round(((mrr - cost) / mrr) * 100) : 0;
  const spendRows: SpendRow[] = caps.map(({ spend_cap: cap, tenant: tenantRow }) => ({
    tenantId: tenantRow.id,
    tenantName: tenantRow.name,
    plan: (["Trial", "Team", "Firm", "Enterprise"].includes(
      tenants.find((row) => row.tenant.id === tenantRow.id)?.plan?.name ?? "",
    )
      ? tenants.find((row) => row.tenant.id === tenantRow.id)?.plan?.name
      : "Trial") as PlanName,
    spent: rollups
      .filter((row) => row.tenantId === tenantRow.id)
      .reduce((sum, row) => sum + Number(row.costUsd), 0),
    cap: Number(cap.limitUsd),
    forecast: rollups
      .filter((row) => row.tenantId === tenantRow.id)
      .reduce((sum, row) => sum + Number(row.costUsd), 0),
    anomaly: false,
  }));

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
        <Tile label="Cost / tenant" value={formatMoney(tenants.length ? Math.round(cost / tenants.length) : 0)} note="30-day average" />
        <Tile label="Over 90% of cap" value={String(spendRows.filter((row) => row.cap && row.spent / row.cap > 0.9).length)} note="alert before they hit it" />
        <Tile label="Anomalies" value="0" note="no automatic anomaly feed" />
      </div>

      <h2 className="ad-section-head">Spend by tenant</h2>
      <SpendTable initialRows={spendRows} />
    </main>
  );
}
