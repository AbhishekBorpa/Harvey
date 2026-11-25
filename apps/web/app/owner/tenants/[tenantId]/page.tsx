import { notFound } from "next/navigation";
import Link from "next/link";
import { TenantDetail } from "@/components/owner/tenant-detail";
import { TenantActions } from "@/components/owner/tenant-actions";
import { TenantStatusPill } from "@/components/owner/status-pill";
import { createDbClient, plan, tenant as tenantTable } from "@harvey/db";
import { eq } from "drizzle-orm";
import type { Tenant } from "@/lib/owner/types";
import { formatDate, formatMoney, formatNumber } from "@/lib/owner/format";

export default async function TenantPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const [row] = await db.select().from(tenantTable).leftJoin(plan, eq(tenantTable.planId, plan.id)).where(eq(tenantTable.id, tenantId));
  if (!row) notFound();
  const tenant: Tenant = {
    id: row.tenant.id,
    name: row.tenant.name,
    slug: row.tenant.slug,
    plan: (row.plan?.name ?? "Trial") as Tenant["plan"],
    region: row.tenant.region,
    status: row.tenant.status as Tenant["status"],
    seatsUsed: 0,
    seatsLimit: 0,
    documents: 0,
    runs30d: 0,
    createdAt: row.tenant.createdAt.toISOString().slice(0, 10),
    lastAdminAction: "No owner action recorded",
    idp: "Not configured",
    scimEnabled: false,
    domains: [],
    dataStores: [],
    connectors: [],
    spendCapUsd: 0,
    spend30dUsd: 0,
    overrides: [],
  };
  if (!tenant) notFound();

  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <div className="mb-8 flex items-center gap-8">
            <Link href="/tenants" className="ad-link text-[11.5px]">Tenants</Link>
            <span className="text-faint">/</span>
            <span className="text-[11.5px] text-meta">{tenant.slug}</span>
          </div>
          <div className="flex items-center gap-12">
            <h1 className="ad-title">{tenant.name}</h1>
            <TenantStatusPill status={tenant.status} />
          </div>
          <p className="ad-subtitle">
            {tenant.idp} · {tenant.region} · created {formatDate(tenant.createdAt)}
          </p>
        </div>
        <TenantActions tenant={tenant} />
      </div>

      <div className="ad-columns">
        <section>
          <TenantDetail tenant={tenant} />
        </section>

        <aside aria-label="Tenant summary">
          <div className="ad-kv-card">
            <h3 className="ad-kv-title">At a glance</h3>
            <div className="ad-kv-row"><span className="ad-kv-key">Plan</span><span className="ad-kv-value">{tenant.plan}</span></div>
            <div className="ad-kv-row"><span className="ad-kv-key">Region</span><span className="ad-kv-value ad-code">{tenant.region}</span></div>
            <div className="ad-kv-row"><span className="ad-kv-key">Seats</span><span className="ad-kv-value">{formatNumber(tenant.seatsUsed)} / {formatNumber(tenant.seatsLimit)}</span></div>
            <div className="ad-kv-row"><span className="ad-kv-key">Documents</span><span className="ad-kv-value">{formatNumber(tenant.documents)}</span></div>
            <div className="ad-kv-row"><span className="ad-kv-key">Runs 30d</span><span className="ad-kv-value">{formatNumber(tenant.runs30d)}</span></div>
            <div className="ad-kv-row"><span className="ad-kv-key">Spend 30d</span><span className="ad-kv-value">{formatMoney(tenant.spend30dUsd)}</span></div>
            <div className="ad-kv-row"><span className="ad-kv-key">Cap</span><span className="ad-kv-value">{formatMoney(tenant.spendCapUsd)}</span></div>
          </div>

          <div className="ad-kv-card">
            <h3 className="ad-kv-title">Data stores</h3>
            {tenant.dataStores.length === 0 ? (
              <p className="m-0 text-[12.5px] text-meta">No data stores configured.</p>
            ) : (
              tenant.dataStores.map((store) => (
                <div className="ad-kv-row" key={store.name}>
                  <span className="ad-kv-key">{store.name}</span>
                  <span className="ad-kv-value ad-code">{store.region}</span>
                </div>
              ))
            )}
          </div>

          <div className="ad-kv-card">
            <h3 className="ad-kv-title">Last owner action</h3>
            <p className="m-0 text-[12.5px] text-ink2">{tenant.lastAdminAction}</p>
            <p className="mt-8 text-[11.5px] text-meta">
              The full history is in the tenant&apos;s Audit tab and in admin audit.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
