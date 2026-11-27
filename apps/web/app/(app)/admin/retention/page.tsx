"use client";

import * as React from "react";
import { Button } from "@harvey/ui";

type ScopeType = "workspace" | "matter" | "client_matter";
type Policy = {
  id: string;
  scopeType: ScopeType;
  scopeId: string | null;
  scope_name: string;
  retentionDays: number;
  litigationHold: boolean;
  description: string | null;
  updatedAt: string;
};
type ScopeOption = { id: string; name: string };
type Estimate = {
  scope_name: string;
  total_documents: number;
  eligible_for_deletion: number;
  within_retention_window: number;
  litigation_hold: boolean;
  retention_days: number;
  note: string;
};

export default function RetentionPoliciesPage() {
  const [policies, setPolicies] = React.useState<Policy[]>([]);
  const [matters, setMatters] = React.useState<ScopeOption[]>([]);
  const [clientMatters, setClientMatters] = React.useState<ScopeOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [scopeType, setScopeType] = React.useState<ScopeType>("workspace");
  const [scopeId, setScopeId] = React.useState("");
  const [retentionDays, setRetentionDays] = React.useState("2555");
  const [litigationHold, setLitigationHold] = React.useState(false);
  const [description, setDescription] = React.useState("");
  const [estimate, setEstimate] = React.useState<Estimate | null>(null);
  const [estimating, setEstimating] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const options = scopeType === "matter" ? matters : scopeType === "client_matter" ? clientMatters : [];

  const load = React.useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/retention/policies", { credentials: "include" }),
      fetch("/api/admin/matters", { credentials: "include" }),
      fetch("/api/client-matters", { credentials: "include" }),
    ])
      .then(async ([pRes, mRes, cmRes]) => {
        const p = await pRes.json();
        if (!pRes.ok) throw new Error(p.error?.message ?? "Could not load policies");
        setPolicies(p.policies ?? []);
        const m = await mRes.json();
        if (mRes.ok) setMatters((m.matters ?? []).map((x: { id: string; name: string }) => ({ id: x.id, name: x.name })));
        const cm = await cmRes.json();
        if (cmRes.ok) setClientMatters((cm.client_matters ?? []).map((x: { id: string; client: string; name: string }) => ({ id: x.id, name: `${x.client} — ${x.name}` })));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  React.useEffect(() => {
    if (scopeType !== "workspace") setScopeId(options[0]?.id ?? "");
    else setScopeId("");
    setEstimate(null);
  }, [scopeType]); // eslint-disable-line react-hooks/exhaustive-deps

  const payload = () => ({
    scope_type: scopeType,
    ...(scopeType !== "workspace" ? { scope_id: scopeId } : {}),
    retention_days: Number(retentionDays),
    litigation_hold: litigationHold,
    ...(description.trim() ? { description: description.trim() } : {}),
  });

  const previewEstimate = async () => {
    if (scopeType !== "workspace" && !scopeId) return;
    setEstimating(true);
    setError(null);
    try {
      const res = await fetch("/api/retention/estimate", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload()),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not compute estimate");
      setEstimate(data.estimate);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not compute estimate");
    } finally {
      setEstimating(false);
    }
  };

  const savePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (scopeType !== "workspace" && !scopeId) return;
    if (!estimate) {
      setStatus("Preview the deletion estimate before saving.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/retention/policies", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload()),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not save policy");
      setStatus(`Retention policy saved for ${estimate.scope_name}.`);
      setEstimate(null);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save policy");
    } finally {
      setSaving(false);
    }
  };

  const removePolicy = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/retention/policies/${id}`, { method: "DELETE", credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not remove policy");
      setStatus("Retention policy removed — this scope now inherits the next most specific policy.");
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove policy");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[40px_40px_48px]">
      <header className="pb-20 border-b border-line">
        <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Retention policies</h1>
        <p className="mt-8 text-[13.5px] text-meta max-w-[760px]">
          Set retention at the workspace, Vault, or client-matter level. The most specific policy wins. Preview how many documents a change affects before you save it.
        </p>
      </header>

      {error && <div role="alert" className="mt-16 p-12 rounded-8 border border-red bg-card text-[12.5px] text-red flex items-center justify-between"><span>{error}</span><button type="button" onClick={() => setError(null)} className="underline text-[11px]">Dismiss</button></div>}
      {status && <div role="status" className="mt-16 p-12 rounded-8 border border-line bg-fill text-[12.5px] text-meta flex items-center justify-between"><span>{status}</span><button type="button" onClick={() => setStatus(null)} className="underline text-[11px]">Dismiss</button></div>}

      <div className="mt-24 grid grid-cols-1 lg:grid-cols-2 gap-20">
        <section className="rounded-10 border border-line bg-white p-[20px_22px]">
          <h2 className="m-0 mb-16 text-[14px] font-semibold text-ink">Configure a policy</h2>
          <form onSubmit={savePolicy} className="flex flex-col gap-14 text-[13px]">
            <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
              Scope
              <select value={scopeType} onChange={(e) => setScopeType(e.target.value as ScopeType)} className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none bg-white">
                <option value="workspace">Entire workspace (default)</option>
                <option value="matter">A Vault / matter</option>
                <option value="client_matter">A client matter</option>
              </select>
            </label>
            {scopeType !== "workspace" && (
              <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
                {scopeType === "matter" ? "Vault / matter" : "Client matter"}
                <select required value={scopeId} onChange={(e) => { setScopeId(e.target.value); setEstimate(null); }} className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none bg-white">
                  {options.length === 0 && <option value="">No options available</option>}
                  {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
              Retention period (days)
              <input type="number" min={1} max={36500} required value={retentionDays} onChange={(e) => { setRetentionDays(e.target.value); setEstimate(null); }} className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none focus:border-input-focus-border" />
              <span className="text-[11px] font-normal text-meta">7 years = 2555 days. Documents younger than this cannot be deleted.</span>
            </label>
            <label className="flex items-center gap-8 text-[12.5px] font-medium text-ink">
              <input type="checkbox" checked={litigationHold} onChange={(e) => { setLitigationHold(e.target.checked); setEstimate(null); }} className="w-[14px] h-[14px]" />
              Litigation hold — block all deletions in this scope
            </label>
            <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
              Description (optional)
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Regulatory requirement — 7 years" className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none focus:border-input-focus-border" />
            </label>

            <div className="flex items-center gap-10">
              <Button variant="ghost" size="sm" type="button" onClick={() => void previewEstimate()} disabled={estimating || (scopeType !== "workspace" && !scopeId)}>
                {estimating ? "Computing…" : "Preview deletion estimate"}
              </Button>
              <Button variant="dark" size="sm" type="submit" disabled={saving || !estimate || (scopeType !== "workspace" && !scopeId)}>
                {saving ? "Saving…" : "Save policy"}
              </Button>
            </div>
            {!estimate && <p className="m-0 text-[11px] text-meta">You must preview the deletion estimate before saving.</p>}
          </form>

          {estimate && (
            <div className="mt-16 p-14 rounded-8 border border-line bg-fill text-[12.5px] text-ink2">
              <p className="m-0 mb-8 font-semibold text-ink">Deletion estimate · {estimate.scope_name}</p>
              <p className="m-0">{estimate.total_documents} document(s) in scope · {estimate.eligible_for_deletion} eligible for deletion · {estimate.within_retention_window} within the {estimate.retention_days}-day window.</p>
              <p className="m-0 mt-6 text-meta">{estimate.note}</p>
            </div>
          )}
        </section>

        <section className="rounded-10 border border-line bg-white p-[20px_22px]">
          <h2 className="m-0 mb-16 text-[14px] font-semibold text-ink">Configured policies ({policies.length})</h2>
          {loading ? (
            <p className="text-[12.5px] text-meta">Loading…</p>
          ) : policies.length === 0 ? (
            <p className="text-[12.5px] text-meta">No policies configured. Deletion is currently unrestricted.</p>
          ) : (
            <div className="flex flex-col gap-8">
              {policies.map((p) => (
                <div key={p.id} className="p-[12px_14px] rounded-8 border border-line bg-card flex items-start justify-between gap-12">
                  <div>
                    <p className="m-0 text-[12.5px] font-medium text-ink">{p.scope_name}</p>
                    <p className="m-0 mt-2 text-[11.5px] text-meta">
                      {p.retentionDays} days · {p.litigationHold ? <span className="text-amber">litigation hold</span> : "no hold"}
                    </p>
                    {p.description && <p className="m-0 mt-2 text-[11.5px] text-meta">{p.description}</p>}
                  </div>
                  <button type="button" disabled={saving} onClick={() => void removePolicy(p.id)} className="text-[11px] text-red hover:underline shrink-0 disabled:opacity-50">Remove</button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
