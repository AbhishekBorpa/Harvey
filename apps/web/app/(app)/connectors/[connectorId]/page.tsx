"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@harvey/ui";

type C = { id: string; name: string; kind: string; enabled: boolean; health: string; authorisedUsers: string | null };
type MatterItem = { id: string; name: string; client: string };

export default function ConnectorDetailPage({ params }: { params: Promise<{ connectorId: string }> }) {
  const resolved = React.use(params);
  const connectorId = resolved.connectorId;
  const [conn, setConn] = React.useState<C | null>(null);
  const [matters, setMatters] = React.useState<MatterItem[]>([]);
  const [matterId, setMatterId] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [syncing, setSyncing] = React.useState(false);
  const [syncResult, setSyncResult] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/admin/connectors", { credentials: "include" }).then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error?.message || "Failed");
        const found = (d.connectors ?? []).find(
          (c: C) => c.id === connectorId || c.name.toLowerCase().replace(/\s+/g, "-") === connectorId,
        );
        setConn(found ?? null);
      }),
      fetch("/api/matters", { credentials: "include" }).then(async (r) => {
        const d = await r.json();
        if (r.ok && Array.isArray(d.matters)) {
          setMatters(d.matters);
          if (d.matters[0]) setMatterId(d.matters[0].id);
        }
      }),
    ])
      .catch((e) => setError(e instanceof Error ? e.message : "Failed"))
      .finally(() => setLoading(false));
  }, [connectorId]);

  const runSync = async () => {
    if (!conn || !matterId) return;
    setSyncing(true);
    setSyncResult(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/connectors/${conn.id}/sync`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matterId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Sync failed");
      setSyncResult(
        `Synced ${data.syncedCount} document(s) via ${data.provider} (${data.mode} mode), ${data.skippedCount} unchanged.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
        <p className="text-[13.5px] text-meta">Loading connector…</p>
      </main>
    );
  }
  if (!conn) {
    return (
      <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
        <p className="text-[13.5px] text-red">{error ?? "Connector not found"}</p>
        <Link href="/connectors" className="text-[12.5px] text-meta hover:text-ink mt-4">← Back to connectors</Link>
      </main>
    );
  }

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px] max-w-[920px]">
      <div className="crumb flex items-center gap-7 text-[12.5px] text-faint mb-4">
        <Link href="/connectors"><span>Connectors</span></Link>
        <span>/</span>
        <b className="text-ink font-medium">{conn.name}</b>
      </div>
      <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">{conn.name}</h1>
      <p className="mt-8 text-[13.5px] text-meta">Kind: {conn.kind} · Health: {conn.health} · Authorised: {conn.authorisedUsers ?? "—"}</p>
      <div className="mt-6">
        <span className={`inline-flex items-center gap-5 h-[19px] px-[6px] rounded-4 text-[10.5px] font-medium border ${conn.enabled ? "bg-green-pill-bg border-green-pill-border text-green" : "bg-white border-line text-meta"}`}>
          <i className={`w-[5px] h-[5px] rounded-full ${conn.enabled ? "bg-green" : "bg-faint"}`} />
          {conn.enabled ? "Enabled" : "Disabled"}
        </span>
      </div>

      <section className="mt-24 rounded-10 border border-line bg-white p-16 flex flex-col gap-12">
        <div className="text-[13px] font-semibold text-ink">DMS Sync to Matter Vault</div>
        <p className="m-0 text-[12.5px] text-meta">
          Synchronize documents from {conn.name} into a permitted Matter. Duplicate hashes are skipped automatically.
        </p>
        <div className="flex flex-wrap items-center gap-8">
          <select
            aria-label="Target matter for DMS sync"
            value={matterId}
            onChange={(e) => setMatterId(e.target.value)}
            className="h-[32px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none min-w-[240px]"
          >
            {matters.length === 0 && <option value="">No matters available</option>}
            {matters.map((m) => (
              <option key={m.id} value={m.id}>{m.name} ({m.client})</option>
            ))}
          </select>
          <Button
            variant="dark"
            size="md"
            disabled={syncing || !conn.enabled || !matterId}
            onClick={() => void runSync()}
          >
            {syncing ? "Syncing…" : "Sync now"}
          </Button>
        </div>
        {error && <p className="m-0 text-[12.5px] text-red">{error}</p>}
        {syncResult && (
          <div className="rounded-8 border border-green-pill-border bg-green-pill-bg px-12 py-8 text-[12.5px] text-green">
            {syncResult}
          </div>
        )}
      </section>
    </main>
  );
}
