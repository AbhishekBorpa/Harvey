"use client";

import * as React from "react";
import { Button, Dialog } from "@harvey/ui";

type M = { name: string; tier: string; context: string; cost: string; status: string };
type R = { task: string; model: string; description: string };

export default function AdminModelsPage() {
  const [models, setModels] = React.useState<M[]>([]);
  const [routing, setRouting] = React.useState<R[]>([]);
  const [configuredProviders, setConfiguredProviders] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [requestOpen, setRequestOpen] = React.useState(false);
  const [requestModelName, setRequestModelName] = React.useState("");
  const [requestReason, setRequestReason] = React.useState("");
  const [requestNotice, setRequestNotice] = React.useState<string | null>(null);
  const [allowPremium, setAllowPremium] = React.useState(true);
  const [hardStop, setHardStop] = React.useState(true);
  const [editingAccess, setEditingAccess] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/admin/models", { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); setModels(d.models ?? []); setRouting(d.routing ?? []); setConfiguredProviders(d.configured_providers ?? []); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const pill = (status: string) => status.toLowerCase().includes("retire") ? "a" : "g";

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Models</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Which models this workspace may use, and which one handles which task.</p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <button
            type="button"
            onClick={() => setRequestOpen(true)}
            className="flex items-center gap-6 h-[30px] px-12 border border-line rounded-6 font-sans text-[12.5px] font-medium text-ink bg-white hover:bg-card"
          >
            Request a model
          </button>
        </div>
      </div>

      {requestNotice && (
        <div className="mt-12 rounded-6 border border-green-pill-border bg-green-pill-bg px-12 py-8 text-[12px] text-green">
          {requestNotice}
        </div>
      )}

      <div className="grid grid-cols-4 gap-14 mt-24">
        {[
          ["Available", loading ? "—" : String(models.length), "in the catalog"],
          ["Routing rules", loading ? "—" : String(routing.length), "active tasks"],
          ["Deprecated", loading ? "—" : String(models.filter((m) => m.status.toLowerCase().includes("retire") || m.status.toLowerCase() === "deprecated").length), "in the catalog"],
          ["Default model", loading ? "—" : (routing[0]?.model ?? "—"), "first routing task"],
          ["Active providers", loading ? "—" : (configuredProviders.length > 0 ? configuredProviders.join(", ") : "None"), "configured keys"],
        ].slice(0, 4).map(([k, v, d]) => (
          <div key={k} className="border border-line rounded-10 p-[13px_15px]">
            <div className="text-[11.5px] text-faint">{k}</div>
            <div className="text-[21px] font-semibold tracking-[-0.022em] mt-6 tabular-nums text-ink">{v}</div>
            <div className="text-[11.5px] text-meta mt-4">{d}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-20 mt-22 items-start">
        <div className="flex-1 min-w-0">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Task routing</h2>
            <div className="p-0">
              {loading && <div className="px-16 py-[13px] text-[12.5px] text-meta">Loading…</div>}
              {routing.map((r) => (
                <div key={r.task} className="flex items-center gap-12 px-16 py-[13px] border-b border-hover-card last:border-b-0">
                  <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{r.task}</b><p className="m-[3px_0_0] text-[11.5px] text-meta">{r.description}</p></div>
                  <span className="inline-flex items-center h-[19px] px-[6px] rounded-4 text-[10.5px] font-medium border bg-white border-line2 text-meta">{r.model}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Available models</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead><tr className="bg-card">{["Model", "Tier", "Context", "Cost", "Status"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr></thead>
                <tbody>
                  {loading && <tr><td colSpan={5} className="px-16 py-[10px] text-[12.5px] text-meta">Loading…</td></tr>}
                  {models.map((m) => (
                    <tr key={m.name} className="hover:bg-hover-ghost-bg">
                      <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px]"><b className="text-ink font-medium">{m.name}</b></td>
                      <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{m.tier}</td>
                      <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2 tabular-nums">{m.context}</td>
                      <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{m.cost}</td>
                      <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px]">
                        <span className={`inline-flex items-center gap-5 h-[19px] px-[6px] rounded-4 text-[10.5px] font-medium border ${pill(m.status) === "g" ? "bg-green-pill-bg border-green-pill-border text-green" : "bg-amber-bg border-amber-line text-amber"}`}><i className={`w-[5px] h-[5px] rounded-full ${pill(m.status) === "g" ? "bg-green" : "bg-amber"}`} />{m.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="w-[316px] flex-0-0-316">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Controls</h2>
            <div className="p-[15px_16px]">
              {[
                ["Allow premium model", allowPremium ? "Yes" : "No"],
                ["Who can use premium", "Partners + Group leads"],
                ["Hard stop at cap", hardStop ? "Yes" : "No"],
                ["Inference region", "EU only"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-divider-kv first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
              ))}
              {editingAccess && (
                <div className="mt-10 pt-10 border-t border-line flex flex-col gap-8 text-[12px] text-ink">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Allow premium model</span>
                    <input type="checkbox" checked={allowPremium} onChange={(e) => setAllowPremium(e.target.checked)} />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Hard stop at cap</span>
                    <input type="checkbox" checked={hardStop} onChange={(e) => setHardStop(e.target.checked)} />
                  </label>
                </div>
              )}
              <div className="mt-12">
                <button
                  type="button"
                  onClick={() => setEditingAccess((prev) => !prev)}
                  className="w-full flex justify-center h-[30px] items-center border border-line rounded-6 text-[12.5px] font-medium text-ink bg-white hover:bg-card"
                >
                  {editingAccess ? "Done" : "Edit access"}
                </button>
              </div>
            </div>
          </div>
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Deprecation</h2>
            <div className="p-[15px_16px]"><p className="m-0 text-[11.5px] text-meta leading-[1.5]">Harvey Legacy retires on 20 Dec. Tasks using it will move to Balanced automatically.</p></div>
          </div>
        </div>
      </div>

      <Dialog open={requestOpen} onClose={() => setRequestOpen(false)} title="Request a model" width={460}>
        <label className="block text-[12px] font-medium text-ink mb-6" htmlFor="req-model-name">Model name / provider</label>
        <input
          id="req-model-name"
          className="w-full h-36 px-10 border border-line rounded-8 text-[13px] text-ink bg-white"
          value={requestModelName}
          onChange={(e) => setRequestModelName(e.target.value)}
          placeholder="e.g. Claude Sonnet 4 (Anthropic)"
        />
        <label className="block text-[12px] font-medium text-ink mt-12 mb-6" htmlFor="req-model-reason">Use case</label>
        <textarea
          id="req-model-reason"
          className="w-full h-72 p-10 border border-line rounded-8 text-[13px] text-ink bg-white resize-none"
          value={requestReason}
          onChange={(e) => setRequestReason(e.target.value)}
          placeholder="Why does your firm need this model?"
        />
        <div className="mt-16 flex justify-end gap-8">
          <Button variant="ghost" onClick={() => setRequestOpen(false)}>Cancel</Button>
          <Button
            variant="dark"
            disabled={!requestModelName.trim() || !requestReason.trim()}
            onClick={() => {
              setRequestNotice(`Model request submitted for "${requestModelName.trim()}". Platform owner review queued.`);
              setRequestOpen(false);
              setRequestModelName("");
              setRequestReason("");
            }}
          >
            Submit request
          </Button>
        </div>
      </Dialog>
    </main>
  );
}