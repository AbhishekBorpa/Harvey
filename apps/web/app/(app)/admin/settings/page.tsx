"use client";

import * as React from "react";

type Overview = {
  workspace_name: string;
  region: string;
  seats_total: number;
  seats_active: number;
};

type WorkspacePolicyState = {
  litigationHold: boolean;
  retentionDays: string;
  enforceMinRetention: boolean;
  ipAllowlist: string;
};

export default function AdminSettingsPage() {
  const [o, setO] = React.useState<Overview | null>(null);
  const [policy, setPolicy] = React.useState<WorkspacePolicyState>({
    litigationHold: false,
    retentionDays: "365",
    enforceMinRetention: false,
    ipAllowlist: "",
  });
  const [savingPolicy, setSavingPolicy] = React.useState(false);
  const [policyStatus, setPolicyStatus] = React.useState<string | null>(null);
  const [notifications, setNotifications] = React.useState<Record<string, boolean>>({
    "Weekly adoption report": true,
    "Connector auth failures": true,
    "Matter access changes": true,
    "New guest invites": true,
  });

  React.useEffect(() => {
    fetch("/api/admin/overview", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setO(d.overview ?? null))
      .catch(() => {});

    fetch("/api/workspace-owner/settings", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.settings) return;
        const dr = (d.settings.dataRetention ?? {}) as Record<string, string>;
        const sec = (d.settings.security ?? {}) as Record<string, string>;
        setPolicy({
          litigationHold: dr["litigation_hold"] === "true",
          retentionDays: dr["retention_days"] ?? "365",
          enforceMinRetention: dr["enforce_min_retention"] === "true",
          ipAllowlist: sec["ip_allowlist"] ?? "",
        });
      })
      .catch(() => {});
  }, []);

  const saveGovernancePolicy = async (next: WorkspacePolicyState) => {
    setSavingPolicy(true);
    setPolicyStatus(null);
    try {
      const res = await fetch("/api/workspace-owner/settings", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataRetention: {
            litigation_hold: next.litigationHold ? "true" : "false",
            retention_days: next.retentionDays.trim() || "365",
            enforce_min_retention: next.enforceMinRetention ? "true" : "false",
          },
          security: {
            ip_allowlist: next.ipAllowlist.trim(),
          },
        }),
      });
      if (!res.ok) throw new Error("Failed to save governance settings");
      setPolicy(next);
      setPolicyStatus("Governance & retention policies saved.");
    } catch {
      setPolicyStatus("Could not save governance policies (workspace owner role required).");
    } finally {
      setSavingPolicy(false);
    }
  };

  const rows = [
    ["Workspace name", o?.workspace_name ?? "—"],
    ["Region", o?.region ?? "—"],
    ["Seats", o?.seats_total != null ? String(o.seats_total) : "—"],
    ["Active members", o?.seats_active != null ? String(o.seats_active) : "—"],
    ["Default retention", `${policy.retentionDays} days${policy.enforceMinRetention ? " (enforced)" : ""}`],
    ["Litigation hold", policy.litigationHold ? "Active (deletions blocked)" : "Inactive"],
    ["IP allow-list", policy.ipAllowlist ? policy.ipAllowlist : "Unrestricted"],
  ];

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Settings</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Workspace identity, retention, litigation hold, and IP allow-listing.
          </p>
        </div>
      </div>

      <div className="border border-line rounded-10 overflow-hidden mt-24 max-w-[720px]">
        <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Workspace</h2>
        <div className="p-[15px_16px]">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-line first:border-t-0">
              <span>{k}</span>
              <b className="text-ink font-medium text-right">{v}</b>
            </div>
          ))}
        </div>
      </div>

      <div className="border border-line rounded-10 overflow-hidden mt-16 max-w-[720px] bg-white">
        <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">
          Retention, Litigation Hold &amp; Network Security
        </h2>
        <div className="p-16 flex flex-col gap-14">
          <div className="flex items-center justify-between gap-12">
            <div>
              <div className="text-[12.5px] font-medium text-ink">Workspace litigation hold</div>
              <div className="text-[11.5px] text-meta">Blocks all document deletions across the workspace with 409 + audit trail.</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={policy.litigationHold}
              aria-label="Workspace litigation hold"
              onClick={() => void saveGovernancePolicy({ ...policy, litigationHold: !policy.litigationHold })}
              className={`w-[34px] h-[20px] rounded-full relative cursor-pointer shrink-0 transition-colors ${policy.litigationHold ? "bg-red" : "bg-faint"}`}
            >
              <span className={`absolute top-[2px] w-[16px] h-[16px] rounded-full bg-white transition-all ${policy.litigationHold ? "left-[16px]" : "left-[2px]"}`} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-12 border-t border-line pt-12">
            <div>
              <div className="text-[12.5px] font-medium text-ink">Minimum retention window (days)</div>
              <div className="text-[11.5px] text-meta">Prevent deletion of documents younger than this threshold when enforced.</div>
            </div>
            <div className="flex items-center gap-8">
              <input
                type="number"
                min={1}
                max={3650}
                value={policy.retentionDays}
                onChange={(e) => setPolicy((p) => ({ ...p, retentionDays: e.target.value }))}
                className="w-[84px] h-[30px] px-8 rounded-8 border border-line text-[12.5px] text-ink"
              />
              <label className="flex items-center gap-5 text-[12px] text-ink2">
                <input
                  type="checkbox"
                  checked={policy.enforceMinRetention}
                  onChange={(e) => setPolicy((p) => ({ ...p, enforceMinRetention: e.target.checked }))}
                />
                Enforce
              </label>
            </div>
          </div>

          <div className="border-t border-line pt-12 flex flex-col gap-6">
            <label className="text-[12.5px] font-medium text-ink">IP Allow-List (IPv4 or CIDR, comma-separated)</label>
            <input
              type="text"
              value={policy.ipAllowlist}
              onChange={(e) => setPolicy((p) => ({ ...p, ipAllowlist: e.target.value }))}
              placeholder="e.g. 10.0.0.0/8, 203.0.113.5"
              className="h-[32px] px-10 rounded-8 border border-line text-[12.5px] text-ink"
            />
          </div>

          <div className="flex items-center justify-between gap-12">
            {policyStatus ? <span className="text-[11.5px] text-meta">{policyStatus}</span> : <span />}
            <button
              type="button"
              onClick={() => void saveGovernancePolicy(policy)}
              disabled={savingPolicy}
              className="h-[30px] px-12 rounded-6 bg-ink text-white text-[12px] font-medium cursor-pointer disabled:opacity-60"
            >
              {savingPolicy ? "Saving…" : "Save policies"}
            </button>
          </div>
        </div>
      </div>

      <div className="border border-line rounded-10 overflow-hidden mt-16 max-w-[720px]">
        <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Notifications</h2>
        <div className="p-0">
          {["Weekly adoption report", "Connector auth failures", "Matter access changes", "New guest invites"].map((t) => {
            const on = notifications[t] ?? true;
            return (
              <div key={t} className="flex items-center gap-12 px-16 py-[13px] border-b border-line last:border-b-0">
                <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{t}</b></div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={t}
                  onClick={() => setNotifications((prev) => ({ ...prev, [t]: !on }))}
                  className={`w-[34px] h-[20px] rounded-full relative cursor-pointer flex-0-0-34 transition-colors ${on ? "bg-green" : "bg-faint"}`}
                >
                  <span className={`absolute top-[2px] w-[16px] h-[16px] rounded-full bg-white transition-all ${on ? "left-[16px]" : "left-[2px]"}`} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
