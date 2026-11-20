"use client";

import * as React from "react";
import Link from "next/link";

type A = { id: string; name: string; status: string; version: number; createdAt: string };

export default function AgentsPage() {
  const [agents, setAgents] = React.useState<A[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/agents", { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); setAgents(d.agents ?? []); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Agents</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Agents that run on a schedule or trigger, with a human approval gate</p>
        </div>
      </div>

      {loading && <p className="mt-24 text-[13.5px] text-meta">Loading agents…</p>}
      {error && <p className="mt-24 text-[13.5px] text-red">{error}</p>}
      {!loading && !error && agents.length === 0 && <p className="mt-24 text-[13.5px] text-meta">No agents yet. Create one to get started.</p>}

      {!loading && !error && agents.length > 0 && (
        <div className="border border-line rounded-10 overflow-hidden mt-24">
          <table className="w-full border-collapse">
            <thead className="bg-card">
              <tr>{["Name", "Status", "Version", "Created", ""].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.id} className="hover:bg-[#FCFCFB]">
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><Link href={`/agents/${a.id}`} className="text-ink font-medium hover:underline">{a.name}</Link></td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{a.status}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 tabular-nums">{a.version}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{new Date(a.createdAt).toLocaleString()}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><button onClick={() => fetch(`/api/agents/${a.id}/runs`, { method: "POST", credentials: "include" }).then((r) => r.json()).catch(() => {})} className="text-[11.5px] text-meta hover:text-ink hover:underline">Run</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}