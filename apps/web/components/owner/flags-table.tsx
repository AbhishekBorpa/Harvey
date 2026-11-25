"use client";

import { useState } from "react";
import { Button, Dialog } from "@harvey/ui";
import { Notice } from "@/components/owner/notice";
import { OverflowMenu } from "@/components/owner/overflow-menu";
import { ReasonDialog } from "@/components/owner/reason-dialog";
import { ToggleSwitch } from "@/components/owner/toggle-switch";
import { formatDate } from "@/lib/owner/format";
import type { FeatureFlag } from "@/lib/owner/types";

type Pending = { kind: "toggle"; flag: FeatureFlag } | null;

export function FlagsTable({ initialRows = [] }: { initialRows?: FeatureFlag[] }) {
  const [rows, setRows] = useState(initialRows);
  const [pending, setPending] = useState<Pending>(null);
  const [creating, setCreating] = useState(false);
  const [key, setKey] = useState("");
  const [scope, setScope] = useState<FeatureFlag["scope"]>("global");
  const [scopeRef, setScopeRef] = useState("all");
  const [owner, setOwner] = useState("ops@harvey");
  const [expiry, setExpiry] = useState("");
  const [rollout, setRollout] = useState("50");
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  const target = pending;

  return (
    <>
      <div className="ad-filter-bar">
        <span className="text-[11.5px] text-meta">
          Flags are runtime switches. Every flag has an owner and an expiry.
        </span>
        <div className="ml-auto">
          <Button variant="dark" onClick={() => setCreating(true)}>New flag</Button>
        </div>
      </div>

      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Flag</th>
              <th className="ad-th">Scope</th>
              <th className="ad-th">Owner</th>
              <th className="ad-th">Expires</th>
              <th className="ad-th ad-th-num">Rollout</th>
              <th className="ad-th">Enabled</th>
              <th className="ad-th"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((flag) => (
              <tr className="ad-tr" key={flag.id}>
                <td className="ad-td"><span className="ad-identity">{flag.key}</span><div className="ad-meta-line">{flag.description}</div></td>
                <td className="ad-td">{flag.scope} · {flag.scopeRef}</td>
                <td className="ad-td">{flag.owner}</td>
                <td className="ad-td">{formatDate(flag.expiresAt)}</td>
                <td className="ad-td ad-td-num">{flag.rollout}%</td>
                <td className="ad-td">
                  <ToggleSwitch checked={flag.enabled} label={`${flag.enabled ? "Disable" : "Enable"} ${flag.key}`} onChange={() => setPending({ kind: "toggle", flag })} />
                </td>
                <td className="ad-td">
                  <OverflowMenu label={`Actions for ${flag.key}`} actions={[{
                    label: "View rollout",
                    onSelect: () => announce(`${flag.key} is rolled out to ${flag.rollout}% of ${flag.scopeRef}.`),
                  }]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ad-table-footer">
        <span>Showing {rows.length} of {rows.length} flags</span>
        <span>{rows.filter((row) => row.enabled).length} enabled · {rows.filter((row) => !row.enabled).length} disabled</span>
      </div>

      <ReasonDialog
        open={target !== null}
        onClose={() => setPending(null)}
        title={!target ? "" : target.flag.enabled ? `Disable ${target.flag.key}` : `Enable ${target.flag.key}`}
        description={!target ? "" : `${target.flag.enabled ? "Disable" : "Enable"} ${target.flag.key} for ${target.flag.scopeRef}? The change is audited with your identity.`}
        confirmLabel={!target ? "Confirm" : target.flag.enabled ? "Disable" : "Enable"}
        onConfirm={() => {
          if (!target) return;
          fetch("/api/admin-platform/feature-flags", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: target.flag.id, enabled: !target.flag.enabled, reason: `${target.flag.enabled ? "Disable" : "Enable"} ${target.flag.key}` }),
          }).then((response) => {
            if (!response.ok) {
              announce("Feature flag update failed.");
              return;
            }
            setRows((current) => current.map((row) => row.id === target.flag.id ? { ...row, enabled: !row.enabled } : row));
            announce(`${target.flag.key} ${target.flag.enabled ? "disabled" : "enabled"}. Audit event recorded.`);
          });
        }}
      />

      <Dialog open={creating} onClose={() => setCreating(false)} title="New feature flag" width={520}>
        <div className="grid grid-cols-2 gap-12">
          <div>
            <label className="ad-field-label" htmlFor="flag-key">Key</label>
            <input id="flag-key" className="ad-field" value={key} onChange={(e) => setKey(e.target.value)} placeholder="new_experience" />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="flag-scope">Scope</label>
            <select id="flag-scope" className="ad-field" value={scope} onChange={(e) => setScope(e.target.value as FeatureFlag["scope"])}>
              <option value="global">Global</option>
              <option value="plan">Plan</option>
              <option value="tenant">Tenant</option>
            </select>
          </div>
          <div>
            <label className="ad-field-label" htmlFor="flag-ref">Scope reference</label>
            <input id="flag-ref" className="ad-field" value={scopeRef} onChange={(e) => setScopeRef(e.target.value)} placeholder="all / Firm / tenant slug" />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="flag-rollout">Rollout %</label>
            <input id="flag-rollout" type="number" min={0} max={100} className="ad-field" value={rollout} onChange={(e) => setRollout(e.target.value)} />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="flag-owner">Owner</label>
            <input id="flag-owner" className="ad-field" value={owner} onChange={(e) => setOwner(e.target.value)} />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="flag-expiry">Expiry</label>
            <input id="flag-expiry" type="date" className="ad-field" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
          </div>
        </div>
        <div className="mt-16">
          <label className="ad-field-label" htmlFor="flag-reason">Reason <span className="text-red">*</span></label>
          <textarea id="flag-reason" className="ad-field h-72 resize-none py-8" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why create this flag?" />
        </div>
        <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
          <Button variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
          <Button variant="dark" disabled={!key.trim() || !scopeRef.trim() || !owner.trim() || !expiry || !reason.trim()} onClick={() => {
            fetch("/api/admin-platform/feature-flags", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                key: key.trim(),
                scope,
                scopeRef: scopeRef.trim(),
                rollout: Math.min(100, Math.max(0, Number(rollout) || 0)),
                owner: owner.trim(),
                expiresAt: expiry,
                reason: reason.trim(),
              }),
            }).then(async (response) => {
              if (!response.ok) {
                announce("Feature flag creation failed.");
                return;
              }
              setRows((current) => [{
                id: `fl_${current.length + 1}`,
                key: key.trim(),
                scope,
                scopeRef: scopeRef.trim(),
                enabled: false,
                rollout: Math.min(100, Math.max(0, Number(rollout) || 0)),
                owner: owner.trim(),
                expiresAt: expiry,
                description: reason.trim(),
              }, ...current]);
              announce(`${key.trim()} created as a disabled flag. Audit event recorded.`);
              setCreating(false);
            });
            setKey("");
            setScope("global");
            setScopeRef("all");
            setOwner("ops@harvey");
            setExpiry("");
            setRollout("50");
            setReason("");
          }}>Create flag</Button>
        </div>
      </Dialog>

      <Notice message={notice} />
    </>
  );
}
