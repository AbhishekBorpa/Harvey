"use client";

import * as React from "react";
import Link from "next/link";

type T = { id: string; title: string; matterId: string | null; createdAt: string };

export default function ThreadsPage() {
  const [threads, setThreads] = React.useState<T[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/threads", { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); setThreads(d.threads ?? []); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_44px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">History</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Every conversation with Harvey, searchable and filterable</p>
        </div>
      </div>

      {loading && <p className="mt-24 text-[13.5px] text-meta">Loading conversations…</p>}
      {error && <p className="mt-24 text-[13.5px] text-red">{error}</p>}
      {!loading && !error && threads.length === 0 && <p className="mt-24 text-[13.5px] text-meta">No conversations yet. Start one from the Assistant.</p>}

      {!loading && !error && threads.length > 0 && (
        <div className="border border-line rounded-10 overflow-hidden mt-24">
          <table className="w-full border-collapse">
            <thead className="bg-card">
              <tr>{["Title", "Matter", "Created"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr>
            </thead>
            <tbody>
              {threads.map((t) => (
                <tr key={t.id} className="hover:bg-[#FCFCFB]">
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><Link href={`/threads/${t.id}`} className="text-ink font-medium hover:underline">{t.title}</Link></td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{t.matterId ?? "—"}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{new Date(t.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}