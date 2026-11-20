import { notFound } from "next/navigation";
import Link from "next/link";
import { TenantDetail } from "@/components/tenant-detail";
import { TenantActions } from "@/components/tenant-actions";
import { TenantStatusPill } from "@/components/status-pill";
import { getTenant } from "@/lib/fixtures";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";

export default async function TenantPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const tenant = getTenant(tenantId);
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
