"use client";

import * as React from "react";
import { Button, Dialog } from "@harvey/ui";

type C = { id: string; name: string; kind: string; enabled: boolean; health: string; authorisedUsers: string | null };

export default function AdminConnectorsPage() {
  const [conns, setConns] = React.useState<C[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [managing, setManaging] = React.useState<C | null>(null);

  const load = React.useCallback(() => {
    setLoading(true);
    fetch("/api/admin/connectors", { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); setConns(d.connectors ?? []); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const toggle = async (c: C) => {
    await fetch(`/api/admin/connectors/${c.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !c.enabled }),
    });
    load();
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Connectors</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">What Harvey can reach, who authorised it, and what is broken.</p>
        </div>
      </div>

      {loading && <p className="mt-24 text-[13.5px] text-meta">Loading connectors…</p>}
      {error && <p className="mt-24 text-[13.5px] text-red">{error}</p>}

      {!loading && !error && (
        <div className="border border-line rounded-10 overflow-hidden mt-24">
          <table className="w-full border-collapse">
            <thead className="bg-card">
              <tr>{["Connector", "Kind", "Enabled", "Authorised", "Health", ""].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr>
            </thead>
            <tbody>
              {conns.map((c) => (
                <tr key={c.id} className="hover:bg-hover-ghost-bg">
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px]"><b className="text-ink font-medium">{c.name}</b></td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{c.kind}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px]">
                    <button onClick={() => toggle(c)} className={`inline-flex items-center gap-5 h-[19px] px-[6px] rounded-4 text-[10.5px] font-medium border ${c.enabled ? "bg-green-pill-bg border-green-pill-border text-green" : "bg-white border-line2 text-meta"}`}><i className={`w-[5px] h-[5px] rounded-full ${c.enabled ? "bg-green" : "bg-faint"}`} />{c.enabled ? "On" : "Off"}</button>
                  </td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{c.authorisedUsers ?? "—"}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{c.health}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px]">
                    <button type="button" onClick={() => setManaging(c)} className="text-[11.5px] text-meta hover:text-ink hover:underline">Manage</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={managing !== null} onClose={() => setManaging(null)} title={managing ? `Manage ${managing.name}` : "Manage connector"} width={440}>
        {managing && (
          <div className="space-y-12 text-[12.5px]">
            <div className="flex justify-between py-6 border-b border-line"><span className="text-meta">Kind</span><b className="text-ink font-medium">{managing.kind}</b></div>
            <div className="flex justify-between py-6 border-b border-line"><span className="text-meta">Health</span><b className="text-ink font-medium">{managing.health}</b></div>
            <div className="flex justify-between py-6 border-b border-line"><span className="text-meta">Authorised</span><b className="text-ink font-medium">{managing.authorisedUsers ?? "Workspace default"}</b></div>
            <div className="flex justify-between items-center py-6"><span className="text-meta">Workspace status</span><b className="text-ink font-medium">{managing.enabled ? "Enabled" : "Disabled"}</b></div>
            <div className="pt-12 flex justify-end gap-8 border-t border-line">
              <Button variant="ghost" onClick={() => setManaging(null)}>Close</Button>
              <Button
                variant="dark"
                onClick={async () => {
                  await toggle(managing);
                  setManaging(null);
                }}
              >
                {managing.enabled ? "Disable connector" : "Enable connector"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </main>
  );
}