"use client";

import * as React from "react";
import { Button, Dialog } from "@harvey/ui";

type ClientMatter = {
  id: string;
  client: string;
  name: string;
  number: string | null;
  source: string;
  wall_count: number;
  document_count: number;
  createdAt: string;
};

type Wall = {
  id: string;
  principalType: string;
  principalId: string;
  principal_name: string;
  reason: string;
};

type Principal = { id: string; name: string; email?: string };

export default function ClientMattersPage() {
  const [matters, setMatters] = React.useState<ClientMatter[]>([]);
  const [users, setUsers] = React.useState<Principal[]>([]);
  const [groups, setGroups] = React.useState<Principal[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [client, setClient] = React.useState("");
  const [name, setName] = React.useState("");
  const [number, setNumber] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  const [selected, setSelected] = React.useState<ClientMatter | null>(null);
  const [detail, setDetail] = React.useState<{ walls: Wall[]; documents: Array<{ id: string; name: string; matterId: string }> } | null>(null);
  const [wallType, setWallType] = React.useState<"user" | "group">("user");
  const [wallPrincipal, setWallPrincipal] = React.useState("");
  const [wallReason, setWallReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/client-matters", { credentials: "include" }),
      fetch("/api/admin/users", { credentials: "include" }),
      fetch("/api/admin/groups", { credentials: "include" }),
    ])
      .then(async ([mRes, uRes, gRes]) => {
        const m = await mRes.json();
        if (!mRes.ok) throw new Error(m.error?.message ?? "Could not load client matters");
        setMatters(m.client_matters ?? []);
        const u = await uRes.json();
        if (uRes.ok) setUsers((u.users ?? []).map((x: { id: string; name: string; email: string }) => ({ id: x.id, name: x.name || x.email })));
        const g = await gRes.json();
        if (gRes.ok) setGroups((g.groups ?? []).map((x: { id: string; name: string }) => ({ id: x.id, name: x.name })));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const openDetail = async (cm: ClientMatter) => {
    setSelected(cm);
    setDetail(null);
    setStatus(null);
    setWallPrincipal("");
    setWallReason("");
    try {
      const res = await fetch(`/api/client-matters/${cm.id}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not load detail");
      setDetail({ walls: data.walls ?? [], documents: data.documents ?? [] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load detail");
    }
  };

  const createMatter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client.trim() || !name.trim()) return;
    setCreating(true);
    setStatus("Creating client matter…");
    try {
      const res = await fetch("/api/client-matters", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client: client.trim(), name: name.trim(), number: number.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Create failed");
      setStatus(`Client matter "${data.client_matter.name}" created.`);
      setCreateOpen(false);
      setClient(""); setName(""); setNumber("");
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setCreating(false);
    }
  };

  const addWall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !wallPrincipal || !wallReason.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/client-matters/${selected.id}/walls`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ principal_type: wallType, principal_id: wallPrincipal, reason: wallReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not add wall");
      setStatus("Ethical wall added. Walled principals can no longer see documents tagged with this client matter.");
      setWallPrincipal(""); setWallReason("");
      await openDetail(selected);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add wall");
    } finally {
      setBusy(false);
    }
  };

  const removeWall = async (wallId: string) => {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/client-matters/${selected.id}/walls/${wallId}`, { method: "DELETE", credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not remove wall");
      setStatus("Ethical wall removed.");
      await openDetail(selected);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove wall");
    } finally {
      setBusy(false);
    }
  };

  const principals = wallType === "user" ? users : groups;

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[40px_40px_48px]">
      <header className="flex items-start justify-between gap-20 pb-20 border-b border-line">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Client matters &amp; ethical walls</h1>
          <p className="mt-8 text-[13.5px] text-meta max-w-[760px]">
            Hold files from several matters in one Vault while each document keeps its own client matter. Ethical walls hide walled documents from the people and groups you specify — in lists, counts, and answers.
          </p>
        </div>
        <Button variant="dark" size="md" onClick={() => { setStatus(null); setCreateOpen(true); }} className="h-[32px] px-14 rounded-6 font-sans text-[12.5px] font-medium">
          + New client matter
        </Button>
      </header>

      {error && <div role="alert" className="mt-16 p-12 rounded-8 border border-red bg-card text-[12.5px] text-red flex items-center justify-between"><span>{error}</span><button type="button" onClick={() => setError(null)} className="underline text-[11px]">Dismiss</button></div>}
      {status && <div role="status" className="mt-16 p-12 rounded-8 border border-line bg-fill text-[12.5px] text-meta flex items-center justify-between"><span>{status}</span><button type="button" onClick={() => setStatus(null)} className="underline text-[11px]">Dismiss</button></div>}

      {loading ? (
        <p className="mt-24 text-[13.5px] text-meta">Loading client matters…</p>
      ) : matters.length === 0 ? (
        <div className="mt-32 p-48 text-center rounded-10 border border-line bg-card">
          <p className="text-[14px] font-semibold text-ink m-0">No client matters yet</p>
          <p className="text-[12.5px] text-meta mt-6 mb-16">Create one to tag documents and apply ethical walls.</p>
          <Button variant="dark" size="sm" onClick={() => setCreateOpen(true)}>Create first client matter</Button>
        </div>
      ) : (
        <div className="mt-20 border border-line rounded-10 overflow-hidden bg-white">
          <table className="w-full text-[13.5px]">
            <thead>
              <tr className="h-[38px] border-b border-line bg-fill text-[11.5px] text-meta font-medium">
                <th className="text-left px-12">Client</th>
                <th className="text-left px-12">Matter</th>
                <th className="text-left px-12">Number</th>
                <th className="text-left px-12">Source</th>
                <th className="text-left px-12">Documents</th>
                <th className="text-left px-12">Walls</th>
                <th className="text-left px-12" />
              </tr>
            </thead>
            <tbody>
              {matters.map((cm) => (
                <tr key={cm.id} className="h-[46px] border-b border-line last:border-b-0 hover:bg-hover-ghost-bg">
                  <td className="px-12 text-ink">{cm.client}</td>
                  <td className="px-12 text-ink2">{cm.name}</td>
                  <td className="px-12 text-faint text-[11.5px]">{cm.number ?? "—"}</td>
                  <td className="px-12 text-meta text-[11.5px]">{cm.source}</td>
                  <td className="px-12 text-ink2">{cm.document_count}</td>
                  <td className="px-12 text-ink2">{cm.wall_count > 0 ? <span className="text-amber">{cm.wall_count} wall{cm.wall_count === 1 ? "" : "s"}</span> : "—"}</td>
                  <td className="px-12"><button type="button" onClick={() => void openDetail(cm)} className="text-[12px] text-blue hover:underline">Manage</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="New Client Matter" width={480}>
        <form onSubmit={createMatter} className="flex flex-col gap-16 text-[13px]">
          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Client
            <input required value={client} onChange={(e) => setClient(e.target.value)} className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none focus:border-input-focus-border" />
          </label>
          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Matter name
            <input required value={name} onChange={(e) => setName(e.target.value)} className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none focus:border-input-focus-border" />
          </label>
          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Matter number (optional)
            <input value={number} onChange={(e) => setNumber(e.target.value)} className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none focus:border-input-focus-border" />
          </label>
          <div className="flex items-center justify-end gap-10 mt-8 pt-12 border-t border-line">
            <Button variant="ghost" size="sm" type="button" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="dark" size="sm" type="submit" disabled={creating || !client.trim() || !name.trim()}>{creating ? "Creating…" : "Create"}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={selected !== null} onClose={() => setSelected(null)} title={selected ? `${selected.client} · ${selected.name}` : ""} width={720}>
        {detail && selected && (
          <div className="flex flex-col gap-20">
            <section>
              <h2 className="text-[12.5px] font-semibold text-ink m-0 mb-8">Ethical walls ({detail.walls.length})</h2>
              <p className="text-[12px] text-meta m-0 mb-12">Walled principals cannot see any of the {selected.document_count} documents tagged with this client matter — in lists, counts, search, or answers.</p>
              <div className="flex flex-col gap-8">
                {detail.walls.map((w) => (
                  <div key={w.id} className="flex items-center justify-between p-[10px_12px] rounded-8 border border-line bg-hover-ghost-bg text-[12.5px]">
                    <div>
                      <span className="text-ink font-medium">{w.principal_name}</span>
                      <span className="text-meta ml-6">({w.principalType})</span>
                      <p className="m-0 mt-2 text-[11px] text-meta">{w.reason}</p>
                    </div>
                    <button type="button" disabled={busy} onClick={() => void removeWall(w.id)} className="text-[11px] text-red hover:underline disabled:opacity-50">Remove</button>
                  </div>
                ))}
                {detail.walls.length === 0 && <p className="text-[12.5px] text-meta">No ethical walls on this client matter.</p>}
              </div>
              <form onSubmit={addWall} className="mt-14 flex flex-col gap-10 p-12 rounded-8 border border-line bg-card">
                <div className="flex gap-10">
                  <select value={wallType} onChange={(e) => { setWallType(e.target.value as "user" | "group"); setWallPrincipal(""); }} className="h-[30px] rounded-6 border border-line px-10 text-[12.5px] text-ink outline-none bg-white">
                    <option value="user">User</option>
                    <option value="group">Group</option>
                  </select>
                  <select required value={wallPrincipal} onChange={(e) => setWallPrincipal(e.target.value)} className="flex-1 h-[30px] rounded-6 border border-line px-10 text-[12.5px] text-ink outline-none bg-white">
                    <option value="">Select {wallType}…</option>
                    {principals.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <input required value={wallReason} onChange={(e) => setWallReason(e.target.value)} placeholder="Reason (e.g. conflict — walled from Project X)" className="h-[30px] rounded-6 border border-line px-10 text-[12.5px] text-ink outline-none focus:border-input-focus-border" />
                <div><Button variant="dark" size="sm" type="submit" disabled={busy || !wallPrincipal || !wallReason.trim()}>{busy ? "Saving…" : "Add wall"}</Button></div>
              </form>
            </section>
            <section>
              <h2 className="text-[12.5px] font-semibold text-ink m-0 mb-8">Tagged documents ({detail.documents.length})</h2>
              {detail.documents.length === 0 ? (
                <p className="text-[12.5px] text-meta">No documents tagged. Tag them from a Vault matter so walls take effect.</p>
              ) : (
                <div className="border border-line rounded-8 overflow-hidden">
                  {detail.documents.map((doc) => (
                    <div key={doc.id} className="h-[34px] flex items-center px-12 border-b border-line last:border-b-0 text-[12px] text-ink">
                      <a href={`/documents/${doc.id}`} className="text-ink hover:underline">{doc.name}</a>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </Dialog>
    </main>
  );
}
