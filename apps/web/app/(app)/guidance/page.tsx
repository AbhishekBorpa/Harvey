"use client";

import * as React from "react";

type R = { id: string; title: string; body: string; enabled: boolean; createdAt: string };

export default function GuidancePage() {
  const [rules, setRules] = React.useState<R[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/guidance", { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); setRules(d.rules ?? []); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Guidance</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Rules Harvey follows without being asked</p>
        </div>
      </div>

      {loading && <p className="mt-24 text-[13.5px] text-meta">Loading guidance…</p>}
      {error && <p className="mt-24 text-[13.5px] text-red">{error}</p>}
      {!loading && !error && rules.length === 0 && <p className="mt-24 text-[13.5px] text-meta">No guidance rules yet.</p>}

      {!loading && !error && rules.length > 0 && (
        <div className="border border-line rounded-10 overflow-hidden mt-24">
          <table className="w-full border-collapse">
            <thead className="bg-card">
              <tr>{["Title", "Body", "Enabled", "Created"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} className="hover:bg-[#FCFCFB]">
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><b className="text-ink font-medium">{r.title}</b></td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{r.body}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{r.enabled ? "On" : "Off"}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{new Date(r.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}