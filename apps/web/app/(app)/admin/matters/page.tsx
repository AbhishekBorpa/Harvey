"use client";

import * as React from "react";

type M = { id: string; name: string; client: string; number: string; status: string; leadUserId: string | null };

export default function AdminMattersPage() {
  const [matters, setMatters] = React.useState<M[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [docs, setDocs] = React.useState<number | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/matters", { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); setMatters(d.matters ?? []); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    fetch("/api/admin/overview", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setDocs(d.overview?.documents ?? null))
      .catch(() => {});
  }, []);

  const active = matters.filter((m) => m.status === "active").length;
  const withoutLead = matters.filter((m) => !m.leadUserId).length;

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Matters</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Where documents live, who can see them, and what is walled off.</p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <button className="flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium hover:bg-hover-dark">New matter</button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-14 mt-24">
        {[
          ["Active matters", loading ? "—" : String(active), `of ${matters.length} total`],
          ["Documents", docs == null ? "—" : String(docs), "in the vault"],
          ["Without a lead", loading ? "—" : String(withoutLead), "unassigned"],
          ["Archived", loading ? "—" : String(matters.filter((m) => m.status === "archived").length), "not shown by default"],
        ].map(([k, v, d]) => (
          <div key={k} className="border border-line rounded-10 p-[13px_15px]">
            <div className="text-[11.5px] text-faint">{k}</div>
            <div className="text-[21px] font-semibold tracking-[-0.022em] mt-6 tabular-nums text-ink">{v}</div>
            <div className="text-[11.5px] text-meta mt-4">{d}</div>
          </div>
        ))}
      </div>

      <div className="border border-line rounded-10 overflow-hidden mt-22">
        <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card flex items-center gap-8">
          All matters
          <label className="ml-auto flex items-center gap-8 h-[30px] px-10 bg-fill rounded-8 text-meta w-[260px] max-w-full">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="7.1" cy="7.1" r="4.4" /><path d="M10.4 10.4 13.2 13.2" /></svg>
            <input type="text" placeholder="Search matters" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
          </label>
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-card">
                {["Matter", "Client", "Lead", "Members", "Docs", "Status", ""].map((h) => (
                  <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="px-16 py-[10px] text-[12.5px] text-meta">Loading matters…</td></tr>}
              {error && <tr><td colSpan={7} className="px-16 py-[10px] text-[12.5px] text-red">{error}</td></tr>}
              {!loading && !error && matters.length === 0 && <tr><td colSpan={7} className="px-16 py-[10px] text-[12.5px] text-meta">No matters yet.</td></tr>}
              {matters.map((m) => (
                <tr key={m.id} className="hover:bg-hover-ghost-bg">
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px]"><b className="text-ink font-medium">{m.name}</b></td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{m.client}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{m.leadUserId ?? "—"}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2 tabular-nums">—</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2 tabular-nums">—</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px]">
                    <span className={`inline-flex items-center gap-5 h-[19px] px-[6px] rounded-4 text-[10.5px] font-medium border ${m.status === "active" ? "bg-green-pill-bg border-green-pill-border text-green" : "bg-white border-line2 text-meta"}`}><i className={`w-[5px] h-[5px] rounded-full ${m.status === "active" ? "bg-green" : "bg-faint"}`} />{m.status}</span>
                  </td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px]"><button className="text-[11.5px] text-meta hover:text-ink hover:underline">Manage ACL</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex gap-20 mt-22 items-start">
        <div className="flex-1 min-w-0">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Ethical walls</h2>
            <div className="p-0">
              <p className="px-16 py-12 text-[12.5px] text-meta">No ethical walls configured in this workspace. Walls block access to a matter for specific people or groups, including retrieval.</p>
            </div>
          </div>
        </div>
        <div className="w-[316px] flex-0-0-316">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Matter defaults</h2>
            <div className="p-[15px_16px]">
              {[["Default access", "Lead + invited"], ["Guest allowed", "Yes, with reason"], ["Retention", "7 years"], ["Archive after", "Manual"]].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-divider-kv first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}