import Link from "next/link";
import { entitlementRows, limitRows, plans, tenants } from "@/lib/fixtures";
import { formatDate } from "@/lib/format";

function Value({ value }: { value: string }) {
  if (value === "Yes") {
    return <span className="text-green">Included</span>;
  }
  if (value === "No") {
    return <span className="text-faint">—</span>;
  }
  return <span className="text-ink">{value}</span>;
}

export default function PlansPage() {
  const overrides = tenants.flatMap((tenant) =>
    tenant.overrides.map((override) => ({ ...override, tenant })),
  );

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

      <h2 className="ad-section-head mt-0">Entitlement matrix</h2>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Entitlement</th>
              <th className="ad-th">Key</th>
              {plans.map((plan) => <th className="ad-th" key={plan}>{plan}</th>)}
            </tr>
          </thead>
          <tbody>
            {entitlementRows.map((row) => (
              <tr className="ad-tr" key={row.key}>
                <td className="ad-td"><span className="ad-identity">{row.label}</span></td>
                <td className="ad-td"><span className="ad-code">{row.key}</span></td>
                {plans.map((plan) => (
                  <td className="ad-td" key={plan}><Value value={row.values[plan]} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="ad-section-head">Limits</h2>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Limit</th>
              <th className="ad-th">Key</th>
              {plans.map((plan) => <th className="ad-th" key={plan}>{plan}</th>)}
            </tr>
          </thead>
          <tbody>
            {limitRows.map((row) => (
              <tr className="ad-tr" key={row.key}>
                <td className="ad-td"><span className="ad-identity">{row.label}</span></td>
                <td className="ad-td"><span className="ad-code">{row.key}</span></td>
                {plans.map((plan) => (
                  <td className="ad-td ad-td-num" key={plan}>{row.values[plan]}</td>
                ))}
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
              {overrides.map((override) => (
                <tr className="ad-tr" key={override.id}>
                  <td className="ad-td">
                    <Link href={`/tenants/${override.tenant.id}`} className="ad-identity hover:text-blue">
                      {override.tenant.name}
                    </Link>
                  </td>
                  <td className="ad-td"><span className="ad-code">{override.key}</span></td>
                  <td className="ad-td">{override.value}</td>
                  <td className="ad-td">{override.reason}</td>
                  <td className="ad-td">{formatDate(override.expiresAt)}</td>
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
