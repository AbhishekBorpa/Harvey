"use client";

import * as React from "react";
import Link from "next/link";

type Overview = {
  workspace_name: string;
  region: string;
  seats_total: number;
  seats_active: number;
  connectors_total: number;
  connectors_enabled: number;
  connectors_degraded: number;
  matters: number;
  documents: number;
  guidance_rules: number;
  library_items: number;
  pending_approvals: number;
};

export default function AdminOverviewPage() {
  const [connectors, setConnectors] = React.useState<any[]>([]);
  const [audit, setAudit] = React.useState<any[]>([]);
  const [overview, setOverview] = React.useState<Overview | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/connectors", { credentials: "include" }).then((r) => r.json()).then((d) => setConnectors(d.connectors ?? [])).catch(() => {});
    fetch("/api/admin/audit?limit=6", { credentials: "include" }).then((r) => r.json()).then((d) => setAudit(d.events ?? [])).catch(() => {});
    fetch("/api/admin/overview", { credentials: "include" }).then((r) => r.json()).then((d) => setOverview(d.overview ?? null)).catch(() => {});
  }, []);

  const o = overview;
  const enabledConns = o?.connectors_enabled ?? connectors.filter((c) => c.enabled).length;
  const degradedConns = o?.connectors_degraded ?? connectors.filter((c) => c.health !== "healthy").length;
  const pending = (o?.pending_approvals ?? 0) + degradedConns;
  const stats = [
    { k: "Seats in use", v: String(o?.seats_active ?? "—"), sub: `/ ${o?.seats_total ?? "—"}`, d: "active members", w: o?.seats_total ? Math.round((o.seats_active / o.seats_total) * 100) : 0 },
    { k: "Needs your decision", v: String(pending), sub: "", d: "approvals & connector issues", w: 0 },
    { k: "Matters", v: String(o?.matters ?? "—"), sub: "", d: `${o?.documents ?? "—"} documents in the vault`, w: 0 },
    { k: "Connectors enabled", v: String(enabledConns), sub: `/ ${o?.connectors_total ?? connectors.length}`, d: `${degradedConns} with issues`, w: 0 },
  ];

  const recent = audit.slice(0, 4).map((e) => ({
    t: `${e.action} · ${e.resourceType}`,
    m: `${e.actorId} · ${new Date(e.createdAt).toLocaleString()}`,
    cls: e.action.includes("denied") ? "warn" : "ok",
  }));
  if (recent.length === 0) recent.push({ t: "No recent admin actions", m: "Activity will appear here", cls: "" });

  // Needs-decision items are derived from real state: pending Shared Spaces
  // approvals and degraded connectors. No fabricated requests.
  const decisionItems: Array<{ title: string; detail: string; href: string }> = [];
  if ((o?.pending_approvals ?? 0) > 0) {
    decisionItems.push({
      title: `${o!.pending_approvals} pending approval${o!.pending_approvals === 1 ? "" : "s"}`,
      detail: "Shared-space invitations and resource shares await a second approver.",
      href: "/spaces",
    });
  }
  for (const c of connectors.filter((c: any) => c.health !== "healthy")) {
    decisionItems.push({
      title: `${c.name} needs attention`,
      detail: `Connector health is ${c.health}.`,
      href: "/admin/connectors",
    });
  }
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Command Center</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Everything about this workspace that only an admin can change.</p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <Link href="/admin/audit" className="flex items-center gap-6 h-[30px] px-12 border border-line rounded-6 font-sans text-[12.5px] font-medium text-ink bg-white hover:bg-card">Audit log</Link>
          <Link href="/admin/users/invite" className="flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium hover:bg-hover-dark">Invite user</Link>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-14 mt-24">
        {stats.map((s) => (
          <div key={s.k} className="border border-line rounded-10 p-[13px_15px]">
            <div className="text-[11.5px] text-faint">{s.k}</div>
            <div className="text-[21px] font-semibold tracking-[-0.022em] mt-6 tabular-nums text-ink">{s.v}<small className="text-[12px] font-normal text-meta ml-4">{s.sub}</small></div>
            <div className="text-[11.5px] text-meta mt-4">{s.d}</div>
            {s.w > 0 && <div className="h-[3px] rounded-3 bg-skeleton-l mt-9 overflow-hidden"><i className="block h-full rounded-3 bg-green" style={{ width: `${s.w}%` }} /></div>}
          </div>
        ))}
      </div>

      <div className="flex gap-20 mt-22 items-start">
        <div className="flex-1 min-w-0">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card flex items-center gap-8">Needs your decision <span className="text-[11px] text-faint font-normal ml-2">{decisionItems.length}</span></h2>
            <div className="p-0">
              {decisionItems.length === 0 ? (
                <p className="px-16 py-12 text-[12.5px] text-meta">Nothing needs your decision right now.</p>
              ) : decisionItems.map((item) => (
                <Link key={item.title} href={item.href} className="flex items-start gap-12 px-16 py-[13px] border-b border-hover-card last:border-b-0 no-underline hover:bg-card">
                  <div className="flex-1 min-w-0">
                    <b className="block text-[12.5px] font-medium text-ink">{item.title}</b>
                    <p className="m-[3px_0_0] text-[11.5px] text-meta leading-[1.45]">{item.detail}</p>
                  </div>
                  <span className="text-faint">→</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Recent admin actions</h2>
            <div className="px-16 py-4">
              {recent.map((r, i) => (
                <div key={`${r.t}-${i}`} className="flex gap-12 py-[9px]">
                  <span className={`w-[7px] h-[7px] rounded-full mt-[5px] flex-0-0-7 ${r.cls === "ok" ? "bg-green" : r.cls === "warn" ? "bg-amber" : "bg-border-focus"}`} />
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
              {[["Name", o?.workspace_name ?? "—"], ["Region", o?.region ?? "—"], ["Seats", String(o?.seats_total ?? "—")], ["Active", String(o?.seats_active ?? "—")]].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-divider-kv first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
              ))}
            </div>
          </div>
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Workspace content</h2>
            <div className="p-[15px_16px]">
              {[["Matters", String(o?.matters ?? "—")], ["Documents", String(o?.documents ?? "—")], ["Guidance rules", String(o?.guidance_rules ?? "—")], ["Library items", String(o?.library_items ?? "—")]].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-divider-kv first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
              ))}
            </div>
          </div>
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Shortcuts</h2>
            <div className="p-0">
              {["Invite someone", "Fix a connector", "Audit an action"].map((s) => (
                <div key={s} className="flex items-center gap-12 px-16 py-[13px] border-b border-hover-card last:border-b-0 cursor-pointer hover:bg-card">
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