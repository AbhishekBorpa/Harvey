"use client";

import * as React from "react";

type E = { id: string; actorId: string; action: string; resourceType: string; resourceId: string | null; traceId: string; createdAt: string };

export default function AdminAuditPage() {
  const [events, setEvents] = React.useState<E[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [action, setAction] = React.useState("");
  const [resource, setResource] = React.useState("");
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  const load = React.useCallback(() => {
    const params = new URLSearchParams({ limit: "50" });
    if (action) params.set("action", action);
    if (resource) params.set("resource", resource);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    setLoading(true);
    setError(null);
    fetch(`/api/admin/audit?${params.toString()}`, { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); setEvents(d.events ?? []); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [action, resource, from, to]);

  React.useEffect(() => { load(); }, [load]);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Audit log</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Every action in this workspace, append-only.</p>
        </div>

        <div className="mt-24 grid grid-cols-4 gap-3 max-w-[860px]">
          <input value={action} onChange={(e) => setAction(e.target.value)} placeholder="Action" className="h-[38px] px-3 border border-line rounded-8 text-[13.5px]" />
          <input value={resource} onChange={(e) => setResource(e.target.value)} placeholder="Resource" className="h-[38px] px-3 border border-line rounded-8 text-[13.5px]" />
          <input value={from} onChange={(e) => setFrom(e.target.value)} type="date" className="h-[38px] px-3 border border-line rounded-8 text-[13.5px]" />
          <input value={to} onChange={(e) => setTo(e.target.value)} type="date" className="h-[38px] px-3 border border-line rounded-8 text-[13.5px]" />
        </div>
      </div>

      {loading && <p className="mt-24 text-[13.5px] text-meta">Loading audit log…</p>}
      {error && <p className="mt-24 text-[13.5px] text-red">{error}</p>}

      {!loading && !error && events.length === 0 && <p className="mt-24 text-[13.5px] text-meta">No events yet.</p>}

      {!loading && !error && events.length > 0 && (
        <div className="border border-line rounded-10 overflow-hidden mt-24">
          <table className="w-full border-collapse">
            <thead className="bg-card">
              <tr>{["Time", "Actor", "Action", "Resource", "Trace"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="hover:bg-hover-ghost-bg">
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{new Date(e.createdAt).toLocaleString()}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink">{e.actorId}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{e.action}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{e.resourceType}{e.resourceId ? ` · ${e.resourceId.slice(0, 8)}` : ""}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-meta font-mono">{e.traceId?.slice(0, 8) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}