"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";

const TABS = ["overview", "approvals", "access", "billing", "usage", "security", "data", "integrations", "notices"] as const;
type Tab = typeof TABS[number];

export default function WorkspaceOwnerPage() {
  return (
    <React.Suspense fallback={null}>
      <WorkspaceOwnerContent />
    </React.Suspense>
  );
}

function WorkspaceOwnerContent() {
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab");
  const tab: Tab = TABS.includes(rawTab as Tab) ? (rawTab as Tab) : "overview";
  const [usage, setUsage] = React.useState<any>(null);
  const [approvals, setApprovals] = React.useState<any[]>([]);
  const [access, setAccess] = React.useState<any[]>([]);
  const [billing, setBilling] = React.useState<any>(null);
  const [security, setSecurity] = React.useState<any>(null);
  const [dataRetention, setDataRetention] = React.useState<any>(null);
  const [integrations, setIntegrations] = React.useState<any[]>([]);
  const [notices, setNotices] = React.useState<any[]>([]);
  const [editing, setEditing] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const load = async (path: string, setter: (d: any) => void) => {
      try { const r = await fetch(`/api/workspace-owner/${path}`, { credentials: "include" }); const d = await r.json(); setter(d); } catch {}
    };
    load("usage", (d) => setUsage(d));
    load("approvals", (d) => setApprovals(d.items ?? []));
    load("access", (d) => setAccess(d.admins ?? []));
    load("settings", (d) => {
      setBilling(d.billing ?? null);
      setSecurity(d.security ?? null);
      setDataRetention(d.dataRetention ?? null);
    });
    load("integrations", (d) => setIntegrations(d.items ?? []));
    load("notices", (d) => setNotices(d.items ?? []));
  }, []);

  const startEdit = (section: string, current: Record<string, string>) => {
    setEditing(section);
    setDraft({ ...current });
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/workspace-owner/settings", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [editing]: draft }),
      });
      if (!res.ok) return;
      const d = await res.json();
      if (editing === "billing") setBilling(d.billing ?? draft);
      if (editing === "security") setSecurity(d.security ?? draft);
      if (editing === "dataRetention") setDataRetention(d.dataRetention ?? draft);
      setEditing(null);
    } catch {
      /* leave the form open on failure */
    } finally {
      setSaving(false);
    }
  };

  const decide = async (id: string, decision: "approved" | "rejected") => {
    try {
      const res = await fetch(`/api/workspace-owner/approvals/${id}/decide`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) return;
      setApprovals((current) => current.filter((a) => a.id !== id));
    } catch {
      /* keep the item visible on failure */
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Workspace owner</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">The things only you can approve: spend, admins, and access that leaves the firm.</p>
        </div>
      </div>

      {tab === "overview" && (
        <div className="mt-24">
          <div className="grid grid-cols-4 gap-14">
            <div className="border border-line rounded-10 p-[13px_15px]"><div className="text-[11.5px] text-faint">Seats</div><div className="text-[21px] font-semibold mt-6 tabular-nums text-ink">{usage?.seats?.used ?? "—"} <small className="text-[12px] font-normal text-meta">/ {usage?.seats?.total ?? "—"}</small></div><div className="text-[11.5px] text-meta mt-4">{usage?.seats?.pending ?? 0} pending invites</div></div>
            <div className="border border-line rounded-10 p-[13px_15px]"><div className="text-[11.5px] text-faint">Model spend this month</div><div className="text-[21px] font-semibold mt-6 tabular-nums text-ink">₹{Math.round((usage?.spend?.used ?? 0) / 100000)}L <small className="text-[12px] font-normal text-meta">/ ₹{Math.round((usage?.spend?.cap ?? 0) / 100000)}L cap</small></div><div className="text-[11.5px] text-meta mt-4">{usage?.spend?.daysLeft ?? "—"} days left</div></div>
            <div className="border border-line rounded-10 p-[13px_15px]"><div className="text-[11.5px] text-faint">Active users</div><div className="text-[21px] font-semibold mt-6 tabular-nums text-ink">{usage?.activeUsers ?? "—"}</div><div className="text-[11.5px] text-meta mt-4">90% of seats</div></div>
            <div className="border border-line rounded-10 p-[13px_15px]"><div className="text-[11.5px] text-faint">Renewal</div><div className="text-[21px] font-semibold mt-6 text-ink">{usage?.renewal ?? "—"}</div><div className="text-[11.5px] text-meta mt-4">Firm plan · annual</div></div>
          </div>

          <div className="border border-line rounded-10 overflow-hidden mt-24">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Waiting on you <span className="text-[11px] text-faint font-normal ml-2">{approvals.length}</span></h2>
            <div className="p-0">
              {approvals.map((a) => (
                <div key={a.id} className="flex items-start gap-12 px-16 py-[13px] border-b border-[#F4F3F1] last:border-b-0">
                  <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{a.title}</b><p className="m-[3px_0_0] text-[11.5px] text-meta">{a.detail}</p><div className="mt-5 text-[11px] text-faint">{a.who}</div></div>
                  <div className="flex gap-6"><button onClick={() => decide(a.id, "approved")} className="h-[26px] px-[9px] rounded-6 text-[11.5px] font-medium bg-ink text-white hover:bg-hover-dark">Approve</button><button onClick={() => decide(a.id, "rejected")} className="h-[26px] px-[9px] rounded-6 text-[11.5px] font-medium border border-line text-ink2 bg-white hover:bg-card">Decline</button></div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-line rounded-10 overflow-hidden mt-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Firm admins <span className="text-[11px] text-faint font-normal ml-2">{access.length}</span></h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead className="bg-card"><tr>{["Name", "Role", "Last active", "MFA"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr></thead>
                <tbody>
                  {access.map((a, i) => (
                    <tr key={i} className="hover:bg-[#FCFCFB]">
                      <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><b className="text-ink font-medium">{a.name}</b></td>
                      <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{a.role}</td>
                      <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{a.lastActive}</td>
                      <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{a.mfa}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "approvals" && (
        <div className="mt-24 border border-line rounded-10 overflow-hidden">
          <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Approvals <span className="text-[11px] text-faint font-normal ml-2">{approvals.length}</span></h2>
          <div className="p-0">
            {approvals.map((a) => (
              <div key={a.id} className="flex items-start gap-12 px-16 py-[13px] border-b border-[#F4F3F1] last:border-b-0">
                <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{a.title}</b><p className="m-[3px_0_0] text-[11.5px] text-meta">{a.detail}</p><div className="mt-5 text-[11px] text-faint">{a.who}</div></div>
                <div className="flex gap-6"><button onClick={() => decide(a.id, "approved")} className="h-[26px] px-[9px] rounded-6 text-[11.5px] font-medium bg-ink text-white hover:bg-hover-dark">Approve</button><button onClick={() => decide(a.id, "rejected")} className="h-[26px] px-[9px] rounded-6 text-[11.5px] font-medium border border-line text-ink2 bg-white hover:bg-card">Decline</button></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "access" && (
        <div className="mt-24 border border-line rounded-10 overflow-hidden">
          <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Firm admins</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-card"><tr>{["Name", "Role", "Last active", "MFA"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr></thead>
              <tbody>
                {access.map((a, i) => (
                  <tr key={i} className="hover:bg-[#FCFCFB]">
                    <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><b className="text-ink font-medium">{a.name}</b></td>
                    <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{a.role}</td>
                    <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{a.lastActive}</td>
                    <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{a.mfa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "billing" && billing && (
        <div className="mt-24 grid grid-cols-1 gap-16 max-w-[720px]">
          <div className="border border-line rounded-10 overflow-hidden">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card flex items-center justify-between">
              Your plan
              {editing !== "billing" && <button onClick={() => startEdit("billing", billing)} className="text-[11.5px] font-medium text-meta hover:text-ink">Edit</button>}
            </h2>
            <div className="p-[15px_16px]">
              {editing === "billing" ? (
                <ConfigEditor draft={draft} setDraft={setDraft} onSave={saveEdit} onCancel={() => setEditing(null)} saving={saving} />
              ) : (
                [["Plan", billing.plan], ["Status", billing.status], ["Seats", billing.seats], ["Rate", billing.rate], ["Next invoice", billing.nextInvoice], ["Payment", billing.payment]].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-[#F3F2F0] first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "usage" && usage && (
        <div className="mt-24 grid grid-cols-1 gap-16 max-w-[720px]">
          <div className="border border-line rounded-10 overflow-hidden">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">This quarter</h2>
            <div className="p-[15px_16px]">
              {[["Documents added", usage.quarter.documents], ["Questions asked", usage.quarter.questions], ["Agent runs", usage.quarter.agentRuns], ["Cost per active user", `₹${usage.quarter.costPerUser}`]].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-[#F3F2F0] first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "security" && security && (
        <div className="mt-24 grid grid-cols-1 gap-16 max-w-[720px]">
          <div className="border border-line rounded-10 overflow-hidden">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card flex items-center justify-between">
              Security
              {editing !== "security" && <button onClick={() => startEdit("security", security)} className="text-[11.5px] font-medium text-meta hover:text-ink">Edit</button>}
            </h2>
            <div className="p-[15px_16px]">
              {editing === "security" ? (
                <ConfigEditor draft={draft} setDraft={setDraft} onSave={saveEdit} onCancel={() => setEditing(null)} saving={saving} />
              ) : (
                [["MFA enrolled", security.mfa], ["SSO", security.sso], ["Break-glass", security.breakGlass], ["Inference region", security.inferenceRegion]].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-[#F3F2F0] first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "data" && dataRetention && (
        <div className="mt-24 grid grid-cols-1 gap-16 max-w-[720px]">
          <div className="border border-line rounded-10 overflow-hidden">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card flex items-center justify-between">
              Data &amp; retention
              {editing !== "dataRetention" && <button onClick={() => startEdit("dataRetention", dataRetention)} className="text-[11.5px] font-medium text-meta hover:text-ink">Edit</button>}
            </h2>
            <div className="p-[15px_16px]">
              {editing === "dataRetention" ? (
                <ConfigEditor draft={draft} setDraft={setDraft} onSave={saveEdit} onCancel={() => setEditing(null)} saving={saving} />
              ) : (
                [["Audit retention", dataRetention.auditRetention], ["Document retention", dataRetention.docRetention], ["Litigation hold", dataRetention.litigationHold], ["Export format", dataRetention.exportFormat]].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-[#F3F2F0] first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "integrations" && (
        <div className="mt-24 border border-line rounded-10 overflow-hidden">
          <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Integrations</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-card"><tr>{["Name", "Kind", "Status"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr></thead>
              <tbody>
                {integrations.map((i, idx) => (
                  <tr key={idx} className="hover:bg-[#FCFCFB]">
                    <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><b className="text-ink font-medium">{i.name}</b></td>
                    <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{i.kind}</td>
                    <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{i.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "notices" && (
        <div className="mt-24 border border-line rounded-10 overflow-hidden">
          <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Notices</h2>
          <div className="p-0">
            {notices.map((n, i) => (
              <div key={i} className="px-16 py-[13px] border-b border-[#F4F3F1] last:border-b-0">
                <b className="block text-[12.5px] font-medium text-ink">{n.title}</b>
                <p className="m-[3px_0_0] text-[11.5px] text-meta">{n.body}</p>
                <span className="block mt-4 text-[10.5px] text-faint">{n.posted}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}

function ConfigEditor({
  draft,
  setDraft,
  onSave,
  onCancel,
  saving,
}: {
  draft: Record<string, string>;
  setDraft: (next: Record<string, string>) => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
}) {
  return (
    <div className="flex flex-col gap-8">
      {Object.entries(draft).map(([key, value]) => (
        <label key={key} className="flex items-center gap-12 text-[11.5px] text-meta">
          <span className="w-[140px] shrink-0">{key}</span>
          <input
            value={value}
            onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
            className="h-30 flex-1 px-8 border border-line rounded-6 text-[12px] text-ink focus:outline-none focus:border-ink"
          />
        </label>
      ))}
      <div className="flex gap-8 mt-4">
        <button onClick={onSave} disabled={saving} className="h-[26px] px-10 rounded-6 bg-ink text-white text-[11.5px] font-medium disabled:opacity-50">
          {saving ? "Saving…" : "Save"}
        </button>
        <button onClick={onCancel} className="h-[26px] px-10 rounded-6 border border-line bg-white text-ink2 text-[11.5px]">Cancel</button>
      </div>
    </div>
  );
}