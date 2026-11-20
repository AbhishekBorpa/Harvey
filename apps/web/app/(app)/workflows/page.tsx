"use client";

import * as React from "react";
import Link from "next/link";

type W = { id: string; name: string; version: number; createdAt: string };

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = React.useState<W[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/workflows", { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); setWorkflows(d.workflows ?? []); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Workflows</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Repeatable multi-step runs with approval gates</p>
        </div>
      </div>

      {loading && <p className="mt-24 text-[13.5px] text-meta">Loading workflows…</p>}
      {error && <p className="mt-24 text-[13.5px] text-red">{error}</p>}
      {!loading && !error && workflows.length === 0 && <p className="mt-24 text-[13.5px] text-meta">No workflows yet. Create one to get started.</p>}

      {!loading && !error && workflows.length > 0 && (
        <div className="border border-line rounded-10 overflow-hidden mt-24">
          <table className="w-full border-collapse">
            <thead className="bg-card">
              <tr>{["Name", "Version", "Created"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr>
            </thead>
            <tbody>
              {workflows.map((w) => (
                <tr key={w.id} className="hover:bg-[#FCFCFB]">
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><Link href={`/workflows/${w.id}`} className="text-ink font-medium hover:underline">{w.name}</Link></td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 tabular-nums">{w.version}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{new Date(w.createdAt).toLocaleString()}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><button onClick={() => fetch(`/api/workflows/${w.id}/runs`, { method: "POST", credentials: "include" }).then((r) => r.json()).catch(() => {})} className="text-[11.5px] text-meta hover:text-ink hover:underline">Run</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}