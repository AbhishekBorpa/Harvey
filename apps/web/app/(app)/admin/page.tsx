"use client";

import * as React from "react";

export default function AdminOverviewPage() {
  const [connectors, setConnectors] = React.useState<any[]>([]);
  const [audit, setAudit] = React.useState<any[]>([]);

  React.useEffect(() => {
    fetch("/api/admin/connectors", { credentials: "include" }).then((r) => r.json()).then((d) => setConnectors(d.connectors ?? [])).catch(() => {});
    fetch("/api/admin/audit?limit=6", { credentials: "include" }).then((r) => r.json()).then((d) => setAudit(d.events ?? [])).catch(() => {});
  }, []);

  const enabledConns = connectors.filter((c) => c.enabled).length;
  const stats = [
    { k: "Seats in use", v: "42", sub: "/ 50", d: "3 invites pending", w: 84 },
    { k: "Needs your decision", v: String(connectors.filter((c) => c.health === "degraded").length + 2), sub: "", d: "connectors, guests, publishes", w: 0 },
    { k: "MFA coverage", v: "40", sub: "/ 42", d: "2 members outstanding", w: 95, warn: true },
    { k: "Connectors enabled", v: String(enabledConns), sub: `/ ${connectors.length || 12}`, d: `${connectors.filter((c) => c.health === "degraded").length} with issues`, w: 0 },
  ];

  const recent = audit.slice(0, 4).map((e) => ({
    t: `${e.action} · ${e.resourceType}`,
    m: `${e.actorId} · ${new Date(e.createdAt).toLocaleString()}`,
    cls: e.action.includes("denied") ? "warn" : "ok",
  }));
  if (recent.length === 0) recent.push({ t: "No recent admin actions", m: "Activity will appear here", cls: "" });
  const pending = [
    { ic: "⚡", b: "Enable the Outlook connector", p: "Requested for the corporate team. Grants mailbox search to 7 members.", who: "Requested by Rachel Stone · 2 hours ago" },
    { ic: "👤", b: "Guest access for counsel@greenfield.com", p: "Read-only on the Greenfield matter, expiring in 90 days.", who: "Requested by Priya Nair · Yesterday" },
    { ic: "⬆", b: "Publish “Clause extractor” firm-wide", p: "Workflow submitted by M&A. Passed its eval set.", who: "Requested by Michael Turner · 3 days ago" },
  ];
  const checklist = [
    ["Connect your document source", "iManage connected · 1,204 documents synced", "Done", "g"],
    ["Enforce SSO", "Entra ID · break-glass account is the owner's", "Done", "g"],
    ["Turn on SCIM", "Groups sync every 15 minutes", "Done", "g"],
    ["Publish firm guidance", "6 rules live · 2 pending review", "Done", "g"],
    ["Require MFA for everyone", "2 members have not enrolled", "2 left", "a"],
    ["Set retention policies", "Default 7 years · litigation 10 years", "Done", "g"],
  ];
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Command Center</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Everything about this workspace that only an admin can change.</p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <button className="flex items-center gap-6 h-[30px] px-12 border border-line rounded-6 font-sans text-[12.5px] font-medium text-ink bg-white hover:bg-card">Audit log</button>
          <button className="flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium hover:bg-hover-dark">Invite user</button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-14 mt-24">
        {stats.map((s) => (
          <div key={s.k} className="border border-line rounded-10 p-[13px_15px]">
            <div className="text-[11.5px] text-faint">{s.k}</div>
            <div className="text-[21px] font-semibold tracking-[-0.022em] mt-6 tabular-nums text-ink">{s.v}<small className="text-[12px] font-normal text-meta ml-4">{s.sub}</small></div>
            <div className="text-[11.5px] text-meta mt-4">{s.d}</div>
            {s.w > 0 && <div className="h-[3px] rounded-3 bg-[#F0EFED] mt-9 overflow-hidden"><i className={`block h-full rounded-3 ${s.warn ? "bg-amber" : "bg-green"}`} style={{ width: `${s.w}%` }} /></div>}
          </div>
        ))}
      </div>

      <div className="flex gap-20 mt-22 items-start">
        <div className="flex-1 min-w-0">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card flex items-center gap-8">Needs your decision <span className="text-[11px] text-faint font-normal ml-2">3</span></h2>
            <div className="p-0">
              {pending.map((r) => (
                <div key={r.b} className="flex items-start gap-12 px-16 py-[13px] border-b border-[#F4F3F1] last:border-b-0">
                  <span className="w-[28px] h-[28px] flex-0-0-28 rounded-7 bg-fill flex items-center justify-center text-ink2">{r.ic}</span>
                  <div className="flex-1 min-w-0">
                    <b className="block text-[12.5px] font-medium text-ink">{r.b}</b>
                    <p className="m-[3px_0_0] text-[11.5px] text-meta leading-[1.45]">{r.p}</p>
                    <div className="mt-5 text-[11px] text-faint">{r.who}</div>
                  </div>
                  <div className="flex gap-6 flex-0-0-auto">
                    <button className="h-[26px] px-[9px] rounded-6 text-[11.5px] font-medium bg-ink text-white hover:bg-hover-dark">Approve</button>
                    <button className="h-[26px] px-[9px] rounded-6 text-[11.5px] font-medium border border-line text-ink2 bg-white hover:bg-card">Decline</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Onboarding checklist <span className="text-[11px] text-faint font-normal ml-2">4 of 6</span></h2>
            <div className="p-0">
              {checklist.map(([t, d, s, c]) => (
                <div key={t} className="flex items-center gap-12 px-16 py-[13px] border-b border-[#F4F3F1] last:border-b-0">
                  <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{t}</b><p className="m-[3px_0_0] text-[11.5px] text-meta">{d}</p></div>
                  <span className={`inline-flex items-center gap-5 h-[19px] px-[6px] rounded-4 text-[10.5px] font-medium border ${c === "g" ? "bg-green-pill-bg border-green-pill-border text-green" : "bg-amber-bg border-amber-line text-amber"}`}><i className={`w-[5px] h-[5px] rounded-full ${c === "g" ? "bg-green" : "bg-amber"}`} />{s}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Recent admin actions</h2>
            <div className="px-16 py-4">
              {recent.map((r) => (
                <div key={r.t} className="flex gap-12 py-[9px]">
                  <span className={`w-[7px] h-[7px] rounded-full mt-[5px] flex-0-0-7 ${r.cls === "ok" ? "bg-green" : r.cls === "warn" ? "bg-amber" : "bg-[#D5D3CF]"}`} />
                  <div className="text-[12px] text-ink2 leading-[1.45]">{r.t}<span className="block text-[11px] text-faint mt-2">{r.m}</span></div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="w-[316px] flex-0-0-316">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Workspace</h2>
            <div className="p-[15px_16px]">
              {[["Plan", "Firm"], ["Region", "EU · Ireland"], ["Owner", "Abhishek Kuntal"], ["Admins", "2 of 3"]].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-[#F3F2F0] first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
              ))}
            </div>
          </div>
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Adoption this week</h2>
            <div className="p-[15px_16px]">
              {[["Active users", "31 of 42"], ["Questions asked", "2,148"], ["Documents added", "412"], ["Idle 30d+", "4 users"]].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-[#F3F2F0] first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
              ))}
            </div>
          </div>
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Shortcuts</h2>
            <div className="p-0">
              {["Invite someone", "Fix a connector", "Audit an action"].map((s) => (
                <div key={s} className="flex items-center gap-12 px-16 py-[13px] border-b border-[#F4F3F1] last:border-b-0 cursor-pointer hover:bg-card">
                  <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{s}</b></div>
                  <span className="text-faint">→</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}