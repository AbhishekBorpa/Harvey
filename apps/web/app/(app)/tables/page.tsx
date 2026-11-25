"use client";

import * as React from "react";
import Link from "next/link";

type T = { id: string; name: string; createdAt: string };
type E = {
  id: string;
  resourceType: string;
  resourceId: string;
  format: string;
  status: string;
  canApprove: boolean;
};

export default function TablesPage() {
  const [tables, setTables] = React.useState<T[]>([]);
  const [exports, setExports] = React.useState<E[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadExports = React.useCallback(async () => {
    const response = await fetch("/api/exports", { credentials: "include", cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message ?? "Could not load exports");
    setExports(data.exports ?? []);
  }, []);

  React.useEffect(() => {
    fetch("/api/review-tables", { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); setTables(d.tables ?? []); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    loadExports().catch((e) => setError(e.message));
  }, [loadExports]);

  const decideExport = async (exportId: string, decision: "approve" | "reject") => {
    try {
      const response = await fetch(`/api/exports/${exportId}/${decision}`, {
        method: "POST",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error?.message ?? `Could not ${decision} export`);
        return;
      }
      await loadExports();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Could not ${decision} export`);
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Review tables</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Build tables across document sets</p>
        </div>
      </div>

      {exports.length > 0 && (
        <section className="mt-24 border border-line rounded-10 overflow-hidden">
          <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">
            Exports and approvals
          </h2>
          <div className="divide-y divide-line">
            {exports.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center gap-10 px-16 py-12 text-[12.5px]">
                <span className="min-w-[220px] flex-1 text-ink2">
                  {item.resourceType.replace("_", " ")} · {item.format.toUpperCase()} · {item.status.replaceAll("_", " ")}
                </span>
                {item.status === "awaiting_approval" && item.canApprove && (
                  <>
                    <button onClick={() => void decideExport(item.id, "approve")} className="rounded-6 bg-ink px-10 py-6 text-[11.5px] text-white">
                      Approve and generate
                    </button>
                    <button onClick={() => void decideExport(item.id, "reject")} className="rounded-6 border border-line px-10 py-6 text-[11.5px] text-ink2">
                      Reject
                    </button>
                  </>
                )}
                {item.status === "ready" && (
                  <a href={`/api/exports/${item.id}/download`} className="text-[11.5px] font-medium text-ink underline">
                    Download
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {loading && <p className="mt-24 text-[13.5px] text-meta">Loading tables…</p>}
      {error && <p className="mt-24 text-[13.5px] text-red">{error}</p>}
      {!loading && !error && tables.length === 0 && <p className="mt-24 text-[13.5px] text-meta">No review tables yet.</p>}

      {!loading && !error && tables.length > 0 && (
        <div className="border border-line rounded-10 overflow-hidden mt-24">
          <table className="w-full border-collapse">
            <thead className="bg-card">
              <tr>{["Name", "Created"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr>
            </thead>
            <tbody>
              {tables.map((t) => (
                <tr key={t.id} className="hover:bg-[#FCFCFB]">
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><Link href={`/tables/${t.id}`} className="text-ink font-medium hover:underline">{t.name}</Link></td>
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