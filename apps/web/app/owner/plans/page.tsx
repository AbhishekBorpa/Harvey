import Link from "next/link";
import { createDbClient, entitlement, plan, tenant, tenantOverride } from "@harvey/db";
import { asc, eq } from "drizzle-orm";
import { formatDate } from "@/lib/owner/format";

export default async function PlansPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const plans = await db.select().from(plan).orderBy(asc(plan.createdAt));
  const entitlementRows = await db.select().from(entitlement).orderBy(asc(entitlement.key));
  const overrides = await db.select().from(tenantOverride).innerJoin(tenant, eq(tenantOverride.tenantId, tenant.id)).orderBy(asc(tenantOverride.createdAt));

  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Plans &amp; entitlements</h1>
          <p className="ad-subtitle">
            Plans are bundles of entitlements. Per-tenant overrides sit on top of
            the plan and carry a reason and an expiry.
          </p>
        </div>
        <div className="whitespace-nowrap rounded-8 border border-line bg-card px-14 py-10 text-[11.5px] text-ink2">
          Enforcement: <span className="ad-code">entitlements.check(tenantId, key)</span>
        </div>
      </div>

      <h2 className="ad-section-head mt-0">Plans</h2>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Plan</th>
              <th className="ad-th ad-th-num">Seat price / month</th>
              <th className="ad-th">Visibility</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((row) => (
              <tr className="ad-tr" key={row.id}>
                <td className="ad-td"><span className="ad-identity">{row.name}</span></td>
                <td className="ad-td ad-td-num">${row.priceSeatMonth}</td>
                <td className="ad-td">{row.isPublic ? "Public" : "Private"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="ad-section-head">Entitlements</h2>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Plan</th>
              <th className="ad-th">Key</th>
              <th className="ad-th">Value</th>
            </tr>
          </thead>
          <tbody>
            {entitlementRows.map((row) => (
              <tr className="ad-tr" key={row.id}>
                <td className="ad-td"><span className="ad-code">{row.planId.slice(0, 8)}</span></td>
                <td className="ad-td"><span className="ad-code">{row.key}</span></td>
                <td className="ad-td">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="ad-section-head">Tenant overrides</h2>
      {overrides.length === 0 ? (
        <div className="rounded-10 border border-line bg-card p-16 text-[12.5px] text-ink2">
          No overrides.
        </div>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th className="ad-th">Tenant</th>
                <th className="ad-th">Key</th>
                <th className="ad-th">Value</th>
                <th className="ad-th">Reason</th>
                <th className="ad-th">Expires</th>
                <th className="ad-th">Created by</th>
              </tr>
            </thead>
            <tbody>
              {overrides.map(({ tenant_override: override, tenant: tenantRow }) => (
                <tr className="ad-tr" key={override.id}>
                  <td className="ad-td">
                    <Link href={`/tenants/${tenantRow.id}`} className="ad-identity hover:text-blue">
                      {tenantRow.name}
                    </Link>
                  </td>
                  <td className="ad-td"><span className="ad-code">{override.key}</span></td>
                  <td className="ad-td">{override.value}</td>
                  <td className="ad-td">{override.reason}</td>
                  <td className="ad-td">{override.expiresAt ? formatDate(override.expiresAt.toISOString()) : "No expiry"}</td>
                  <td className="ad-td">{override.createdBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
