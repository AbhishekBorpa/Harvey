"use client";

import * as React from "react";
import Link from "next/link";

type C = { id: string; name: string; kind: string; enabled: boolean; health: string; authorisedUsers: string | null };

export default function ConnectorDetailPage({ params }: { params: Promise<{ connectorId: string }> }) {
  const resolved = React.use(params);
  const connectorId = resolved.connectorId;
  const [conn, setConn] = React.useState<C | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/connectors", { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); const found = (d.connectors ?? []).find((c: C) => c.id === connectorId || c.name.toLowerCase().replace(/\s+/g, "-") === connectorId); setConn(found ?? null); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [connectorId]);

  if (loading) return <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]"><p className="text-[13.5px] text-meta">Loading connector…</p></main>;
  if (error || !conn) return <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]"><p className="text-[13.5px] text-red">{error ?? "Connector not found"}</p><Link href="/connectors" className="text-[12.5px] text-meta hover:text-ink mt-4">← Back to connectors</Link></main>;

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="crumb flex items-center gap-7 text-[12.5px] text-faint mb-4">
        <Link href="/connectors"><span>Connectors</span></Link>
        <span>/</span>
        <b className="text-ink font-medium">{conn.name}</b>
      </div>
      <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">{conn.name}</h1>
      <p className="mt-8 text-[13.5px] text-meta">Kind: {conn.kind} · Health: {conn.health} · Authorised: {conn.authorisedUsers ?? "—"}</p>
      <div className="mt-6">
        <span className={`inline-flex items-center gap-5 h-[19px] px-[6px] rounded-4 text-[10.5px] font-medium border ${conn.enabled ? "bg-green-pill-bg border-green-pill-border text-green" : "bg-white border-line2 text-meta"}`}><i className={`w-[5px] h-[5px] rounded-full ${conn.enabled ? "bg-green" : "bg-[#B7B5B0]"}`} />{conn.enabled ? "Enabled" : "Disabled"}</span>
      </div>
    </main>
  );
}