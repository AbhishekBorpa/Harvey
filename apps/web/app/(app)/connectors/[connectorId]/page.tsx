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
  const [isAnsarada, setIsAnsarada] = React.useState(false);
  const [isNetDocuments, setIsNetDocuments] = React.useState(false);
  const [ndFolder, setNdFolder] = React.useState("all");
  const [ndDocs, setNdDocs] = React.useState<Array<{ id: string; name: string; excerpt: string; clientMatterSuggestion?: { client: string; name: string; number?: string } }>>([]);
  const [ndSelected, setNdSelected] = React.useState<string[]>([]);
  const [ndClientMatter, setNdClientMatter] = React.useState("");
  const [ndClientMatters, setNdClientMatters] = React.useState<Array<{ id: string; name: string }>>([]);
  const [ndMode, setNdMode] = React.useState<string | null>(null);
  const [ndImporting, setNdImporting] = React.useState(false);
  const [roomId, setRoomId] = React.useState("deal-room-1");
  const [roomFiles, setRoomFiles] = React.useState<Array<{ id: string; name: string; excerpt: string; size: number }>>([]);
  const [selectedFiles, setSelectedFiles] = React.useState<string[]>([]);
  const [roomMode, setRoomMode] = React.useState<string | null>(null);
  const [importing, setImporting] = React.useState(false);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/admin/connectors", { credentials: "include" }).then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error?.message || "Failed");
        const found = (d.connectors ?? []).find(
          (c: C) => c.id === connectorId || c.name.toLowerCase().replace(/\s+/g, "-") === connectorId,
        );
        setConn(found ?? null);
        setIsAnsarada((found?.name ?? "").toLowerCase().includes("ansarada"));
        setIsNetDocuments((found?.name ?? "").toLowerCase().replace(/\s/g, "").includes("netdocuments"));
      }),
      fetch("/api/client-matters", { credentials: "include" }).then(async (r) => {
        const d = await r.json();
        if (r.ok) setNdClientMatters((d.client_matters ?? []).map((cm: { id: string; client: string; name: string }) => ({ id: cm.id, name: `${cm.client} — ${cm.name}` })));
      }).catch(() => {}),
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

  const loadRoom = async () => {
    if (!roomId.trim()) return;
    setError(null);
    try {
      const res = await fetch(`/api/ansarada/rooms/${encodeURIComponent(roomId)}/files`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not list data room");
      setRoomFiles(data.files ?? []);
      setRoomMode(data.mode ?? null);
      setSelectedFiles([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not list data room");
    }
  };

  const importFiles = async () => {
    if (!conn || !matterId || selectedFiles.length === 0) return;
    setImporting(true);
    setSyncResult(null);
    setError(null);
    try {
      const res = await fetch("/api/ansarada/import", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectorId: conn.id, matterId, roomId, file_ids: selectedFiles }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Import failed");
      setSyncResult(`Imported ${data.syncedCount} file(s) into the matter Vault (${data.mode} mode), ${data.skippedCount} unchanged.`);
      setSelectedFiles([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const loadNdFolder = async () => {
    if (!ndFolder.trim()) return;
    setError(null);
    try {
      const res = await fetch(`/api/netdocuments/folders/${encodeURIComponent(ndFolder)}/documents`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not list NetDocuments files");
      setNdDocs(data.documents ?? []);
      setNdMode(data.mode ?? null);
      setNdSelected([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not list NetDocuments files");
    }
  };

  const importNd = async () => {
    if (!conn || !matterId || ndSelected.length === 0) return;
    setNdImporting(true);
    setSyncResult(null);
    setError(null);
    try {
      const res = await fetch("/api/netdocuments/import", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectorId: conn.id,
          matterId,
          folderId: ndFolder,
          items: ndSelected.map((id) => ({ id, ...(ndClientMatter ? { clientMatterId: ndClientMatter } : {}) })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Import failed");
      setSyncResult(`Imported ${data.syncedCount} document(s) into the matter Vault (${data.mode} mode), ${data.skippedCount} unchanged. ${data.client_matters_linked} linked to a client matter.`);
      setNdSelected([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setNdImporting(false);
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

      {error && <p className="mt-16 m-0 text-[12.5px] text-red">{error}</p>}
      {syncResult && (
        <div className="mt-16 rounded-8 border border-green-pill-border bg-green-pill-bg px-12 py-8 text-[12.5px] text-green">
          {syncResult}
        </div>
      )}

      {isNetDocuments && (
        <section className="mt-24 rounded-10 border border-line bg-white p-16 flex flex-col gap-12">
          <div>
            <div className="text-[13px] font-semibold text-ink">NetDocuments bulk import</div>
            <p className="m-0 mt-2 text-[12.5px] text-meta">
              Select up to 200 files from a folder and import them into a matter Vault in one action. Assign a client matter so document-level ethical walls apply immediately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-8">
            <input
              aria-label="NetDocuments folder"
              value={ndFolder}
              onChange={(e) => setNdFolder(e.target.value)}
              placeholder="Folder (e.g. all)"
              className="h-[32px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none min-w-[200px]"
            />
            <Button variant="ghost" size="sm" onClick={() => void loadNdFolder()} disabled={!ndFolder.trim()}>Browse files</Button>
            {ndMode && <span className="text-[11px] text-meta">{ndMode === "live" ? "Live repository" : "Local manifest"}</span>}
            {ndDocs.length > 0 && (
              <span className="text-[11px] text-meta ml-auto">{ndSelected.length} / {ndDocs.length} selected</span>
            )}
          </div>
          {ndDocs.length > 0 && (
            <>
              <div className="flex items-center gap-8">
                <button type="button" onClick={() => setNdSelected(ndDocs.map((d) => d.id))} className="text-[11px] text-blue hover:underline">Select all ({ndDocs.length})</button>
                <button type="button" onClick={() => setNdSelected([])} className="text-[11px] text-meta hover:text-ink underline">Clear</button>
                <span className="text-[11px] text-faint">Max 200 per import</span>
              </div>
              <div className="border border-line rounded-8 overflow-auto max-h-[300px]">
                {ndDocs.map((d) => {
                  const on = ndSelected.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setNdSelected((prev) => on ? prev.filter((x) => x !== d.id) : [...prev, d.id])}
                      className={`w-full flex items-center gap-10 p-[8px_12px] border-b border-line last:border-b-0 text-left transition-colors ${on ? "bg-fill" : "hover:bg-hover-ghost-bg"}`}
                    >
                      <span className={`w-[13px] h-[13px] shrink-0 rounded-4 border flex items-center justify-center text-[9px] ${on ? "bg-ink border-ink text-white" : "border-border-active"}`}>{on ? "✓" : ""}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[12px] text-ink truncate">{d.name}</span>
                        <span className="block text-[10.5px] text-meta truncate">{d.excerpt}</span>
                      </span>
                      {d.clientMatterSuggestion && <span className="text-[10px] text-blue shrink-0">{d.clientMatterSuggestion.client} · {d.clientMatterSuggestion.name}</span>}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <div className="flex flex-wrap items-center gap-8">
            <select
              aria-label="Target matter for NetDocuments import"
              value={matterId}
              onChange={(e) => setMatterId(e.target.value)}
              className="h-[32px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none min-w-[220px]"
            >
              {matters.length === 0 && <option value="">No matters available</option>}
              {matters.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.client})</option>)}
            </select>
            <select
              aria-label="Client matter for imported files"
              value={ndClientMatter}
              onChange={(e) => setNdClientMatter(e.target.value)}
              className="h-[32px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none min-w-[220px]"
            >
              <option value="">No client matter (optional)</option>
              {ndClientMatters.map((cm) => <option key={cm.id} value={cm.id}>{cm.name}</option>)}
            </select>
            <Button variant="dark" size="md" disabled={ndImporting || !conn.enabled || !matterId || ndSelected.length === 0} onClick={() => void importNd()}>
              {ndImporting ? "Importing…" : `Import ${ndSelected.length} document${ndSelected.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </section>
      )}

      {isAnsarada && (
        <section className="mt-24 rounded-10 border border-line bg-white p-16 flex flex-col gap-12">
          <div>
            <div className="text-[13px] font-semibold text-ink">Ansarada data room import</div>
            <p className="m-0 mt-2 text-[12.5px] text-meta">
              Browse a diligence data room and import selected files into a matter Vault — no download and re-upload. Imports are audited and duplicate hashes are skipped.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-8">
            <input
              aria-label="Ansarada room ID"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="Data room ID"
              className="h-[32px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none min-w-[200px]"
            />
            <Button variant="ghost" size="sm" onClick={() => void loadRoom()} disabled={!roomId.trim()}>Browse files</Button>
            {roomMode && <span className="text-[11px] text-meta">{roomMode === "live" ? "Live data room" : "Local manifest"}</span>}
          </div>
          {roomFiles.length > 0 && (
            <div className="border border-line rounded-8 overflow-hidden">
              {roomFiles.map((f) => {
                const on = selectedFiles.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFiles((prev) => on ? prev.filter((x) => x !== f.id) : [...prev, f.id])}
                    className={`w-full flex items-center gap-10 p-[10px_12px] border-b border-line last:border-b-0 text-left transition-colors ${on ? "bg-fill" : "hover:bg-hover-ghost-bg"}`}
                  >
                    <span className={`w-[14px] h-[14px] shrink-0 rounded-4 border flex items-center justify-center text-[9px] ${on ? "bg-ink border-ink text-white" : "border-border-active"}`}>{on ? "✓" : ""}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[12.5px] text-ink truncate">{f.name}</span>
                      <span className="block text-[11px] text-meta truncate">{f.excerpt}</span>
                    </span>
                    <span className="text-[11px] text-faint shrink-0">{f.size ? `${Math.round(f.size / 1024)} KB` : "—"}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-8">
            <select
              aria-label="Target matter for Ansarada import"
              value={matterId}
              onChange={(e) => setMatterId(e.target.value)}
              className="h-[32px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none min-w-[240px]"
            >
              {matters.length === 0 && <option value="">No matters available</option>}
              {matters.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.client})</option>)}
            </select>
            <Button variant="dark" size="md" disabled={importing || !conn.enabled || !matterId || selectedFiles.length === 0} onClick={() => void importFiles()}>
              {importing ? "Importing…" : `Import ${selectedFiles.length} file${selectedFiles.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </section>
      )}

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
      </section>
    </main>
  );
}
