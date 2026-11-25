"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Dialog } from "@harvey/ui";
import { Icon } from "@/components/owner/icon";
import { Notice } from "@/components/owner/notice";
import { OverflowMenu } from "@/components/owner/overflow-menu";
import { ReasonDialog } from "@/components/owner/reason-dialog";
import { StatusPill } from "@/components/owner/status-pill";
import { ToggleSwitch } from "@/components/owner/toggle-switch";
import type { ModelRow } from "@/lib/owner/types";

type Pending = { model: ModelRow; kind: "toggle" | "deprecate" } | null;

const statusTone: Record<string, { label: string; tone: "green" | "amber" | "red" }> = {
  ga: { label: "GA", tone: "green" },
  preview: { label: "Preview", tone: "amber" },
  deprecated: { label: "Deprecated", tone: "red" },
  killed: { label: "Killed", tone: "red" },
};

export function ModelsTable({ initialRows = [] }: { initialRows?: ModelRow[] }) {
  const [rows, setRows] = useState(initialRows);
  const [pending, setPending] = useState<Pending>(null);
  const [adding, setAdding] = useState(false);
  const [newId, setNewId] = useState("");
  const [newProvider, setNewProvider] = useState("anthropic");
  const [newName, setNewName] = useState("");
  const [newContext, setNewContext] = useState("200000");
  const [newCostIn, setNewCostIn] = useState("3.00");
  const [newCostOut, setNewCostOut] = useState("15.00");
  const [newStatus, setNewStatus] = useState<"ga" | "preview">("ga");
  const [newLatency, setNewLatency] = useState("standard");
  const [newReason, setNewReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  const target = pending;

  return (
    <>
      <div className="ad-filter-bar">
        <Link href="/owner/models/routing" className="ad-link text-[12.5px]">
          Routing table →
        </Link>
        <span className="text-[11.5px] text-meta">
          Kill switches are runtime flags — no deploy required.
        </span>
        <div className="ml-auto">
          <Button variant="dark" onClick={() => setAdding(true)}>
            <Icon name="plus" size={12} />
            Add model
          </Button>
        </div>
      </div>

      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Model</th>
              <th className="ad-th">Provider</th>
              <th className="ad-th">Context</th>
              <th className="ad-th ad-th-num">Cost / 1k in</th>
              <th className="ad-th ad-th-num">Cost / 1k out</th>
              <th className="ad-th">Latency</th>
              <th className="ad-th">Status</th>
              <th className="ad-th">Enabled</th>
              <th className="ad-th"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((model) => (
              <tr key={model.id} className="ad-tr">
                <td className="ad-td"><span className="ad-identity">{model.name}</span><div className="ad-meta-line">{model.id}</div></td>
                <td className="ad-td">{model.provider}</td>
                <td className="ad-td ad-th-num">{model.context}</td>
                <td className="ad-td ad-th-num">${model.costIn.toFixed(2)}</td>
                <td className="ad-td ad-th-num">${model.costOut.toFixed(2)}</td>
                <td className="ad-td">{model.latencyClass}</td>
                <td className="ad-td">
                  <StatusPill label={(statusTone[model.status] ?? statusTone["ga"]!).label} tone={(statusTone[model.status] ?? statusTone["ga"]!).tone} />
                </td>
                <td className="ad-td">
                  <ToggleSwitch
                    checked={model.enabled}
                    label={`${model.enabled ? "Disable" : "Enable"} ${model.name}`}
                    onChange={() => setPending({ model, kind: "toggle" })}
                  />
                </td>
                <td className="ad-td">
                  <OverflowMenu
                    label={`Actions for ${model.name}`}
                    actions={[
                      {
                        label: "Mark deprecated",
                        onSelect: () => setPending({ model, kind: "deprecate" }),
                      },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ad-table-footer">
        <span>Showing {rows.length} of {rows.length} models</span>
        <span>Deprecation: mark → warn tenants → reroute → remove</span>
      </div>

      <ReasonDialog
        open={target !== null}
        onClose={() => setPending(null)}
        title={
          !target ? "" :
          target.kind === "deprecate" ? `Deprecate ${target.model.name}` :
          target.model.enabled ? `Disable ${target.model.name}` : `Enable ${target.model.name}`
        }
        description={
          !target ? "" :
          target.kind === "deprecate" ? `Mark ${target.model.name} deprecated? Tenants are warned and the routing chain must be updated before removal.` :
          target.model.enabled ? `Kill ${target.model.name} globally? Requests fall back to the next model in each routing chain immediately.` :
          `Re-enable ${target.model.name}? It becomes available to routing chains again.`
        }
        confirmLabel={!target ? "Confirm" : target.kind === "deprecate" ? "Mark deprecated" : target.model.enabled ? "Disable" : "Enable"}
        onConfirm={async (reason) => {
          if (!target) return;
          const payload =
            target.kind === "deprecate"
              ? { id: target.model.id, status: "deprecated", reason }
              : { id: target.model.id, enabled: !target.model.enabled, reason };
          const res = await fetch("/api/admin-platform/models", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            announce(err.error?.message ?? "Failed to update model");
            return;
          }
          if (target.kind === "deprecate") {
            setRows((current) => current.map((row) => row.id === target.model.id ? { ...row, status: "deprecated", enabled: false } : row));
            announce(`${target.model.name} marked deprecated. Tenant warning queued.`);
          } else {
            setRows((current) => current.map((row) => row.id === target.model.id ? { ...row, enabled: !row.enabled } : row));
            announce(`${target.model.name} ${target.model.enabled ? "disabled" : "enabled"}. Audit event recorded.`);
          }
        }}
      />

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add LLM model" width={500}>
        {error && <div className="mb-12 rounded-6 border border-red/30 bg-red/5 px-10 py-6 text-[12px] text-red">{error}</div>}
        <div className="grid grid-cols-2 gap-12">
          <div>
            <label className="ad-field-label" htmlFor="model-provider">Provider</label>
            <input id="model-provider" className="ad-field" value={newProvider} onChange={(e) => setNewProvider(e.target.value)} placeholder="anthropic" />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="model-id">Model ID slug</label>
            <input id="model-id" className="ad-field" value={newId} onChange={(e) => setNewId(e.target.value)} placeholder="anthropic/claude-sonnet-4" />
          </div>
        </div>
        <div className="mt-12 grid grid-cols-2 gap-12">
          <div>
            <label className="ad-field-label" htmlFor="model-name">Display name</label>
            <input id="model-name" className="ad-field" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Claude Sonnet 4" />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="model-context">Context window</label>
            <input id="model-context" type="number" className="ad-field" value={newContext} onChange={(e) => setNewContext(e.target.value)} />
          </div>
        </div>
        <div className="mt-12 grid grid-cols-4 gap-12">
          <div>
            <label className="ad-field-label" htmlFor="model-cost-in">In $/1k</label>
            <input id="model-cost-in" className="ad-field" value={newCostIn} onChange={(e) => setNewCostIn(e.target.value)} />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="model-cost-out">Out $/1k</label>
            <input id="model-cost-out" className="ad-field" value={newCostOut} onChange={(e) => setNewCostOut(e.target.value)} />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="model-status">Status</label>
            <select id="model-status" className="ad-field" value={newStatus} onChange={(e) => setNewStatus(e.target.value as "ga" | "preview")}>
              <option value="ga">GA</option>
              <option value="preview">Preview</option>
            </select>
          </div>
          <div>
            <label className="ad-field-label" htmlFor="model-latency">Latency</label>
            <select id="model-latency" className="ad-field" value={newLatency} onChange={(e) => setNewLatency(e.target.value)}>
              <option value="fast">fast</option>
              <option value="standard">standard</option>
              <option value="reasoning">reasoning</option>
            </select>
          </div>
        </div>
        <div className="mt-12">
          <label className="ad-field-label" htmlFor="model-reason">Reason <span className="text-red">*</span></label>
          <textarea id="model-reason" className="ad-field h-64 resize-none py-8" value={newReason} onChange={(e) => setNewReason(e.target.value)} placeholder="Why make this model available to firms?" />
        </div>
        <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
          <Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          <Button variant="dark" disabled={saving || !newId.trim() || !newProvider.trim() || !newName.trim() || !newReason.trim()} onClick={async () => {
            setSaving(true);
            setError(null);
            try {
              const res = await fetch("/api/admin-platform/models", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  id: newId.trim(),
                  provider: newProvider.trim(),
                  name: newName.trim(),
                  context: Number(newContext) || 128000,
                  costIn: newCostIn.trim(),
                  costOut: newCostOut.trim(),
                  status: newStatus,
                  latencyClass: newLatency,
                  reason: newReason.trim(),
                }),
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error?.message ?? "Failed to add model");
              const m = data.model;
              setRows((current) => [
                ...current,
                {
                  id: m.id,
                  provider: m.provider,
                  name: m.name,
                  context: String(m.context),
                  costIn: Number(m.costIn),
                  costOut: Number(m.costOut),
                  status: m.status,
                  latencyClass: m.latencyClass,
                  enabled: m.status !== "killed",
                },
              ]);
              announce(`${m.name} added to model catalogue. Audit event recorded.`);
              setAdding(false);
              setNewId("");
              setNewName("");
              setNewReason("");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Failed to add model");
            } finally {
              setSaving(false);
            }
          }}>{saving ? "Adding…" : "Add model"}</Button>
        </div>
      </Dialog>

      <Notice message={notice} />
    </>
  );
}
