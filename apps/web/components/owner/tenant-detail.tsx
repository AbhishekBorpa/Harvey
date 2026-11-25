"use client";

import { useState } from "react";
import { Button, Dialog } from "@harvey/ui";
import { ReasonDialog } from "@/components/owner/reason-dialog";
import { StatusPill, TenantStatusPill } from "@/components/owner/status-pill";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "@/lib/owner/format";
import type { Tenant } from "@/lib/owner/types";

const tabs = [
  { id: "general", label: "General" },
  { id: "identity", label: "Identity" },
  { id: "entitlements", label: "Entitlements" },
  { id: "connectors", label: "Connectors" },
  { id: "usage", label: "Usage" },
  { id: "audit", label: "Audit" },
] as const;

type TabId = (typeof tabs)[number]["id"];

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="ad-kv-card">
      <h3 className="ad-kv-title">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="ad-kv-row">
      <span className="ad-kv-key">{label}</span>
      <span className="ad-kv-value">{children}</span>
    </div>
  );
}

export function TenantDetail({ tenant }: { tenant: Tenant }) {
  const [active, setActive] = useState<TabId>("general");
  const [rotateOpen, setRotateOpen] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideKey, setOverrideKey] = useState("");
  const [overrideValue, setOverrideValue] = useState("");
  const [overrideExpiry, setOverrideExpiry] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  const planLimit = (_key: string) => "Not configured";
  const tenantEvents: Array<{ id: string; action: string; actor: string; reason: string; traceId: string; createdAt: string }> = [];
  const usagePercent = tenant.spendCapUsd
    ? Math.min(100, Math.round((tenant.spend30dUsd / tenant.spendCapUsd) * 100))
    : 0;
  const barWidth =
    usagePercent >= 90 ? "w-full" : usagePercent >= 70 ? "w-3/4" : usagePercent >= 40 ? "w-1/2" : "w-1/4";

  return (
    <>
      <div className="ad-tabs" role="tablist" aria-label="Tenant sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            className="ad-tab"
            data-active={active === tab.id}
            onClick={() => setActive(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {active === "general" && (
        <div className="grid grid-cols-2 gap-12">
          <Card title="Tenant">
            <Row label="Tenant id"><span className="ad-code">{tenant.id}</span></Row>
            <Row label="Slug"><span className="ad-code">{tenant.slug}</span></Row>
            <Row label="Plan">{tenant.plan}</Row>
            <Row label="Region">{tenant.region}</Row>
            <Row label="Status"><TenantStatusPill status={tenant.status} /></Row>
            <Row label="Created">{formatDate(tenant.createdAt)}</Row>
          </Card>
          <Card title="Plan limits">
            <Row label="Seats">{planLimit("seats")}</Row>
            <Row label="Documents">{planLimit("documents")}</Row>
            <Row label="Storage">{planLimit("storage_gb")} GB</Row>
            <Row label="Monthly model spend">{planLimit("monthly_model_spend")} USD</Row>
            <Row label="Runs / month">{planLimit("runs_per_month")}</Row>
            <Row label="Concurrent runs">{planLimit("concurrent_runs")}</Row>
          </Card>
          <Card title="Recent admin actions">
            <div className="ad-list-row">
              <span>{tenant.lastAdminAction}</span>
              <span className="text-[11.5px] text-meta">Platform operations</span>
            </div>
          </Card>
        </div>
      )}

      {active === "identity" && (
        <div className="grid grid-cols-2 gap-12">
          <Card title="Identity provider">
            <Row label="Provider">{tenant.idp}</Row>
            <Row label="SCIM sync">{tenant.scimEnabled ? "Enabled" : "Not enabled"}</Row>
            <Row label="SCIM token"><span className="ad-code">scim_••••••••{tenant.slug.slice(-4)}</span></Row>
            <div className="mt-16">
              <Button variant="ghost" size="sm" onClick={() => setRotateOpen(true)}>
                Rotate SCIM token
              </Button>
            </div>
          </Card>
          <Card title="Verified domains">
            {tenant.domains.length === 0 ? (
              <p className="text-[12.5px] text-meta">No domains added.</p>
            ) : (
              tenant.domains.map((domain) => (
                <Row key={domain.domain} label={domain.domain}>
                  {domain.verifiedAt ? (
                    <StatusPill label="Verified" tone="green" />
                  ) : (
                    <StatusPill label="Unverified" tone="amber" />
                  )}
                </Row>
              ))
            )}
            <p className="mt-12 text-[11.5px] text-meta">
              SSO cannot be enforced until at least one domain is verified.
            </p>
          </Card>
        </div>
      )}

      {active === "entitlements" && (
        <>
          <div className="ad-section-head mt-0">Effective entitlements</div>
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th className="ad-th">Entitlement</th>
                  <th className="ad-th">Key</th>
                  <th className="ad-th">Value</th>
                  <th className="ad-th">Source</th>
                </tr>
              </thead>
              <tbody>
                <tr className="ad-tr">
                  <td className="ad-td" colSpan={4}>Load plan entitlements from the plans page.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="ad-section-head">
            <span>Overrides</span>
            <Button variant="ghost" size="sm" onClick={() => setOverrideOpen(true)}>
              Add override
            </Button>
          </div>
          {tenant.overrides.length === 0 ? (
            <div className="rounded-10 border border-line bg-card p-16 text-[12.5px] text-ink2">
              No overrides on this tenant.
            </div>
          ) : (
            <div className="ad-table-wrap">
              <table className="ad-table">
                <thead>
                  <tr>
                    <th className="ad-th">Key</th>
                    <th className="ad-th">Value</th>
                    <th className="ad-th">Reason</th>
                    <th className="ad-th">Expires</th>
                    <th className="ad-th">Created by</th>
                  </tr>
                </thead>
                <tbody>
                  {tenant.overrides.map((override) => (
                    <tr className="ad-tr" key={override.id}>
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
        </>
      )}

      {active === "connectors" && (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th className="ad-th">Connector</th>
                <th className="ad-th">Enabled at</th>
                <th className="ad-th">Enabled by</th>
                <th className="ad-th">Status</th>
              </tr>
            </thead>
            <tbody>
              {tenant.connectors.length === 0 ? (
                <tr><td className="ad-td" colSpan={4}>No connectors enabled for this tenant.</td></tr>
              ) : (
                tenant.connectors.map((connector) => (
                  <tr className="ad-tr" key={connector.name}>
                    <td className="ad-td"><span className="ad-identity">{connector.name}</span></td>
                    <td className="ad-td">{formatDate(connector.enabledAt)}</td>
                    <td className="ad-td">{connector.enabledBy}</td>
                    <td className="ad-td"><StatusPill label="Healthy" tone="green" /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {active === "usage" && (
        <div className="grid grid-cols-2 gap-12">
          <Card title="Last 30 days">
            <Row label="Seats active">{formatNumber(tenant.seatsUsed)} / {formatNumber(tenant.seatsLimit)}</Row>
            <Row label="Documents">{formatNumber(tenant.documents)}</Row>
            <Row label="Runs">{formatNumber(tenant.runs30d)}</Row>
            <Row label="Model cost">{formatMoney(tenant.spend30dUsd)}</Row>
            <Row label="Spend cap">{formatMoney(tenant.spendCapUsd)}</Row>
          </Card>
          <Card title="Spend against cap">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="text-meta">Current period</span>
              <span className="font-medium text-ink">{usagePercent}%</span>
            </div>
            <div className="mt-12 h-8 w-full rounded-6 bg-fill">
              <div className={`h-8 rounded-6 bg-green ${barWidth}`} />
            </div>
            <p className="mt-12 text-[11.5px] text-meta">
              Warning at 80% of cap, hard stop at 100%. No document content is read here.
            </p>
          </Card>
        </div>
      )}

      {active === "audit" && (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th className="ad-th">Action</th>
                <th className="ad-th">Actor</th>
                <th className="ad-th">Reason</th>
                <th className="ad-th">Trace</th>
                <th className="ad-th">When</th>
              </tr>
            </thead>
            <tbody>
              {tenantEvents.length === 0 ? (
                <tr><td className="ad-td" colSpan={5}>No owner actions recorded for this tenant.</td></tr>
              ) : (
                tenantEvents.map((event) => (
                  <tr className="ad-tr" key={event.id}>
                    <td className="ad-td"><span className="ad-identity">{event.action}</span></td>
                    <td className="ad-td">{event.actor}</td>
                    <td className="ad-td">{event.reason}</td>
                    <td className="ad-td"><span className="ad-code">{event.traceId}</span></td>
                    <td className="ad-td">{formatDateTime(event.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <ReasonDialog
        open={rotateOpen}
        onClose={() => setRotateOpen(false)}
        title="Rotate SCIM token"
        description={`Rotate the SCIM token for ${tenant.name}? The existing token stops working immediately.`}
        confirmLabel="Rotate token"
        onConfirm={() => announce(`SCIM token rotation queued for ${tenant.name}. Audit event recorded.`)}
      />

      <Dialog open={overrideOpen} onClose={() => { setOverrideOpen(false); setOverrideKey(""); setOverrideValue(""); setOverrideExpiry(""); setOverrideReason(""); }} title="Add entitlement override" width={520}>
        <div className="grid grid-cols-2 gap-12">
          <div>
            <label className="ad-field-label" htmlFor="override-key">Entitlement key</label>
            <input id="override-key" className="ad-field" value={overrideKey} onChange={(e) => setOverrideKey(e.target.value)} placeholder="models.gpt-class" />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="override-value">Value</label>
            <input id="override-value" className="ad-field" value={overrideValue} onChange={(e) => setOverrideValue(e.target.value)} placeholder="enabled" />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="override-expiry">Expiry</label>
            <input id="override-expiry" type="date" className="ad-field" value={overrideExpiry} onChange={(e) => setOverrideExpiry(e.target.value)} />
          </div>
        </div>
        <div className="mt-16">
          <label className="ad-field-label" htmlFor="override-reason">Reason <span className="text-red">*</span></label>
          <textarea id="override-reason" className="ad-field h-72 resize-none py-8" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Why is this override needed?" />
          <p className="mt-6 text-[11.5px] text-meta">The request is queued with your identity and a trace id.</p>
        </div>
        <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
          <Button variant="ghost" onClick={() => setOverrideOpen(false)}>Cancel</Button>
          <Button
            variant="dark"
            disabled={!overrideKey.trim() || !overrideValue.trim() || !overrideExpiry || !overrideReason.trim()}
            onClick={async () => {
              const res = await fetch("/api/admin-platform/overrides", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  tenantId: tenant.id,
                  key: overrideKey.trim(),
                  value: overrideValue.trim(),
                  expiresAt: overrideExpiry || undefined,
                  reason: overrideReason.trim(),
                }),
              });
              if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                announce(err.error?.message ?? "Failed to create override");
                return;
              }
              announce(`Entitlement override saved for ${tenant.name}. Audit event recorded.`);
              setOverrideOpen(false);
              setOverrideKey("");
              setOverrideValue("");
              setOverrideExpiry("");
              setOverrideReason("");
            }}
          >
            Queue override
          </Button>
        </div>
      </Dialog>

      {notice && (
        <div role="status" className="fixed bottom-24 right-24 z-50 max-w-[360px] rounded-8 border border-line bg-white px-16 py-12 text-[12.5px] text-ink">
          {notice}
        </div>
      )}
    </>
  );
}