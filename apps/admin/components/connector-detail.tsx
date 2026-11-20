"use client";

import { useState } from "react";
import { Button } from "@harvey/ui";
import { Notice } from "@/components/notice";
import { ReasonDialog } from "@/components/reason-dialog";
import { StatusPill } from "@/components/status-pill";
import { ToggleSwitch } from "@/components/toggle-switch";
import { tenants } from "@/lib/fixtures";
import { formatDateTime } from "@/lib/format";
import type { Connector } from "@/lib/types";

type Pending =
  | { kind: "toggle"; tenantId: string; tenantName: string; enable: boolean }
  | { kind: "credentials" }
  | null;

export function ConnectorDetail({ connector }: { connector: Connector }) {
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(tenants.map((tenant) => [
      tenant.id,
      tenant.connectors.some((item) => item.name === connector.name),
    ])),
  );
  const [pending, setPending] = useState<Pending>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  const incomplete = connector.certification.filter((item) => !item.done).length;

  return (
    <>
      <div className="ad-columns">
        <section>
          <div className="ad-kv-card">
            <h3 className="ad-kv-title">Scopes requested</h3>
            {connector.scopes.length === 0 ? (
              <p className="m-0 text-[12.5px] text-meta">No scopes declared.</p>
            ) : (
              <div className="flex flex-wrap gap-6">
                {connector.scopes.map((scope) => (
                  <span key={scope} className="ad-code rounded-5 border border-line bg-card px-8 py-4">
                    {scope}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="ad-kv-card">
            <h3 className="ad-kv-title">Partner credentials</h3>
            <div className="ad-kv-row">
              <span className="ad-kv-key">Partner reference</span>
              <span className="ad-kv-value ad-code">{connector.partnerRef}</span>
            </div>
            <div className="ad-kv-row">
              <span className="ad-kv-key">Client secret</span>
              <span className="ad-kv-value ad-code">••••••••••••••••</span>
            </div>
            <div className="mt-12">
              <Button variant="ghost" size="sm" onClick={() => setPending({ kind: "credentials" })}>
                Rotate client secret
              </Button>
            </div>
          </div>

          <h2 className="ad-section-head">Per-tenant enablement</h2>
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th className="ad-th">Tenant</th>
                  <th className="ad-th">Plan</th>
                  <th className="ad-th">Region</th>
                  <th className="ad-th">Status</th>
                  <th className="ad-th">Enabled</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((tenant) => (
                  <tr className="ad-tr" key={tenant.id}>
                    <td className="ad-td"><span className="ad-identity">{tenant.name}</span></td>
                    <td className="ad-td">{tenant.plan}</td>
                    <td className="ad-td ad-code">{tenant.region}</td>
                    <td className="ad-td">
                      <StatusPill label={tenant.status.charAt(0).toUpperCase() + tenant.status.slice(1)} tone={tenant.status === "active" ? "green" : tenant.status === "trial" ? "amber" : tenant.status === "suspended" ? "red" : "neutral"} />
                    </td>
                    <td className="ad-td">
                      <ToggleSwitch
                        checked={enabled[tenant.id] ?? false}
                        label={`${enabled[tenant.id] ? "Disable" : "Enable"} ${connector.name} for ${tenant.name}`}
                        onChange={() => setPending({ kind: "toggle", tenantId: tenant.id, tenantName: tenant.name, enable: !enabled[tenant.id] })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="ad-section-head">Error samples</h2>
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th className="ad-th">Sample id</th>
                  <th className="ad-th">Tenant</th>
                  <th className="ad-th">Code</th>
                  <th className="ad-th">When</th>
                </tr>
              </thead>
              <tbody>
                {connector.errorSamples.length === 0 ? (
                  <tr><td className="ad-td" colSpan={4}>No recent errors.</td></tr>
                ) : (
                  connector.errorSamples.map((sample) => (
                    <tr className="ad-tr" key={sample.id}>
                      <td className="ad-td ad-code">{sample.id}</td>
                      <td className="ad-td">{sample.tenant}</td>
                      <td className="ad-td ad-code">{sample.code}</td>
                      <td className="ad-td">{formatDateTime(sample.at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside aria-label="Connector health and certification">
          <div className="ad-kv-card">
            <h3 className="ad-kv-title">Health</h3>
            <div className="ad-kv-row"><span className="ad-kv-key">Auth failure rate</span><span className="ad-kv-value">{connector.authFailureRate}%</span></div>
            <div className="ad-kv-row"><span className="ad-kv-key">Last successful sync</span><span className="ad-kv-value">{connector.lastSync === "—" ? "—" : formatDateTime(connector.lastSync)}</span></div>
            <div className="ad-kv-row"><span className="ad-kv-key">Enabled tenants</span><span className="ad-kv-value">{Object.values(enabled).filter(Boolean).length}</span></div>
            <div className="ad-kv-row"><span className="ad-kv-key">Kind</span><span className="ad-kv-value">{connector.kind}</span></div>
          </div>

          <div className="ad-kv-card">
            <h3 className="ad-kv-title">Certification checklist</h3>
            {incomplete > 0 && (
              <div className="mb-12"><StatusPill label={`${incomplete} outstanding`} tone="amber" /></div>
            )}
            {connector.certification.map((item) => (
              <div className="ad-kv-row" key={item.label}>
                <span className="ad-kv-key">{item.label}</span>
                <span className="ad-kv-value">
                  <StatusPill label={item.done ? "Done" : "Pending"} tone={item.done ? "green" : "amber"} />
                </span>
              </div>
            ))}
            <p className="mt-12 text-[11.5px] text-meta">
              All four items must be done before this connector can be offered
              more widely.
            </p>
          </div>

          <div className="ad-kv-card">
            <h3 className="ad-kv-title">Documentation</h3>
            <a href={connector.docsUrl} className="ad-link text-[12.5px]" target="_blank" rel="noreferrer">
              Partner docs ↗
            </a>
          </div>
        </aside>
      </div>

      <ReasonDialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={
          pending?.kind === "credentials"
            ? "Rotate partner credentials"
            : pending?.enable
              ? `Enable ${connector.name}`
              : `Disable ${connector.name}`
        }
        description={
          pending?.kind === "credentials"
            ? `Rotate the stored client secret for ${connector.name}? The old secret stops working immediately.`
            : pending
              ? `${pending.enable ? "Enable" : "Disable"} ${connector.name} for ${pending.tenantName}? The change is audited with your identity.`
              : ""
        }
        confirmLabel={pending?.kind === "credentials" ? "Rotate secret" : pending?.enable ? "Enable" : "Disable"}
        onConfirm={() => {
          if (!pending) return;
          if (pending.kind === "credentials") {
            announce(`${connector.name} credentials rotated. Audit event recorded.`);
          } else {
            setEnabled((current) => ({ ...current, [pending.tenantId]: pending.enable }));
            announce(`${connector.name} ${pending.enable ? "enabled" : "disabled"} for ${pending.tenantName}. Audit event recorded.`);
          }
        }}
      />

      <Notice message={notice} />
    </>
  );
}
