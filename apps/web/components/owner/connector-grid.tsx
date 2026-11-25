"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button, Dialog } from "@harvey/ui";
import { Icon } from "@/components/owner/icon";
import { Notice } from "@/components/owner/notice";
import { OverflowMenu } from "@/components/owner/overflow-menu";
import { ReasonDialog } from "@/components/owner/reason-dialog";
import { StatusPill } from "@/components/owner/status-pill";
import { formatDateTime } from "@/lib/owner/format";
import type { Connector } from "@/lib/owner/types";

const statusTone = {
  certified: { label: "Certified", tone: "green" as const },
  preview: { label: "Preview", tone: "amber" as const },
  disabled: { label: "Disabled", tone: "red" as const },
};

export function ConnectorGrid({ initialRows = [] }: { initialRows?: Connector[] }) {
  const [rows, setRows] = useState(initialRows);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [disableTarget, setDisableTarget] = useState<Connector | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newKind, setNewKind] = useState<"API" | "MCP">("API");
  const [newStatus, setNewStatus] = useState<"ga" | "preview">("preview");
  const [newScopes, setNewScopes] = useState("documents.read");
  const [newDocsUrl, setNewDocsUrl] = useState("");
  const [newReason, setNewReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const visible = useMemo(() => rows.filter((connector) =>
    (!search || connector.name.toLowerCase().includes(search.toLowerCase())) &&
    (status === "all" || connector.status === status)), [rows, search, status]);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  return (
    <>
      <div className="ad-filter-bar">
        <input className="ad-filter-input w-[220px]" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search connectors" aria-label="Search connectors" />
        <select className="ad-filter-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="certified">Certified</option>
          <option value="preview">Preview</option>
          <option value="disabled">Disabled</option>
        </select>
        <div className="ml-auto">
          <Button variant="dark" onClick={() => setAdding(true)}>
            <Icon name="plus" size={12} />
            Add connector
          </Button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="border-y border-line py-24 text-[13.5px] text-ink2">
          No connectors match these filters.
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-12">
          {visible.map((connector) => (
            <div key={connector.id} className="rounded-10 border border-line bg-white p-16">
              <div className="flex items-start justify-between gap-8">
                <div>
                  <div className="text-[12.5px] font-medium text-ink">{connector.name}</div>
                  <div className="mt-4 text-[11.5px] text-meta">{connector.scopes.length} {connector.scopes.length === 1 ? "scope" : "scopes"} · {connector.kind}</div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="rounded-5 border border-line bg-card px-6 py-2 text-[11px] text-ink2">{connector.kind}</span>
                  <OverflowMenu label={`Actions for ${connector.name}`} actions={[{
                    label: "Disable globally",
                    destructive: true,
                    onSelect: () => setDisableTarget(connector),
                  }]} />
                </div>
              </div>
              <div className="mt-12 flex items-center gap-8">
                <StatusPill label={statusTone[connector.status].label} tone={statusTone[connector.status].tone} />
                <span className="text-[11.5px] text-meta">{connector.enabledTenants} {connector.enabledTenants === 1 ? "tenant" : "tenants"} enabled</span>
              </div>
              <div className="mt-12 border-t border-line pt-12 text-[11.5px] text-meta">
                <div className="flex justify-between"><span>Auth failures</span><span className="text-ink2">{connector.authFailureRate}%</span></div>
                <div className="mt-4 flex justify-between"><span>Last sync</span><span className="text-ink2">{connector.lastSync === "—" ? "—" : formatDateTime(connector.lastSync)}</span></div>
              </div>
              <Link href={`/owner/connectors/${connector.id}`} className="ad-link mt-12 inline-block text-[12px]">
                Open →
              </Link>
            </div>
          ))}
        </div>
      )}

      <ReasonDialog
        open={disableTarget !== null}
        onClose={() => setDisableTarget(null)}
        title={disableTarget ? `Disable ${disableTarget.name} globally` : "Disable connector"}
        description="Disable this connector for every tenant immediately? This is a runtime change and needs no deploy."
        confirmLabel="Disable globally"
        onConfirm={async (reason) => {
          if (!disableTarget) return;
          const res = await fetch("/api/admin-platform/connectors", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: disableTarget.id, status: "disabled", globalEnabled: false, reason }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            announce(err.error?.message ?? "Failed to disable connector");
            return;
          }
          setRows((current) => current.map((row) => row.id === disableTarget.id ? { ...row, status: "disabled" } : row));
          announce(`${disableTarget.name} disabled globally. Audit event recorded.`);
        }}
      />

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add connector" width={480}>
        {error && <div className="mb-12 rounded-6 border border-red/30 bg-red/5 px-10 py-6 text-[12px] text-red">{error}</div>}
        <label className="ad-field-label" htmlFor="connector-name">Connector name</label>
        <input id="connector-name" className="ad-field" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. iManage" />
        <div className="mt-12 grid grid-cols-2 gap-12">
          <div>
            <label className="ad-field-label" htmlFor="connector-kind">Kind</label>
            <select id="connector-kind" className="ad-field" value={newKind} onChange={(e) => setNewKind(e.target.value as "API" | "MCP")}>
              <option value="API">API</option>
              <option value="MCP">MCP</option>
            </select>
          </div>
          <div>
            <label className="ad-field-label" htmlFor="connector-status">Status</label>
            <select id="connector-status" className="ad-field" value={newStatus} onChange={(e) => setNewStatus(e.target.value as "ga" | "preview")}>
              <option value="preview">Preview</option>
              <option value="ga">Certified (GA)</option>
            </select>
          </div>
        </div>
        <div className="mt-12">
          <label className="ad-field-label" htmlFor="connector-scopes">Scopes (comma-separated)</label>
          <input id="connector-scopes" className="ad-field" value={newScopes} onChange={(e) => setNewScopes(e.target.value)} placeholder="documents.read, matters.read" />
        </div>
        <div className="mt-12">
          <label className="ad-field-label" htmlFor="connector-docs">Docs URL</label>
          <input id="connector-docs" className="ad-field" value={newDocsUrl} onChange={(e) => setNewDocsUrl(e.target.value)} placeholder="https://docs.example.com" />
        </div>
        <div className="mt-12">
          <label className="ad-field-label" htmlFor="connector-reason">Reason <span className="text-red">*</span></label>
          <textarea id="connector-reason" className="ad-field h-72 resize-none py-8" value={newReason} onChange={(e) => setNewReason(e.target.value)} placeholder="Why add this connector?" />
        </div>
        <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
          <Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          <Button variant="dark" disabled={saving || !newName.trim() || !newReason.trim()} onClick={async () => {
            setSaving(true);
            setError(null);
            try {
              const scopes = newScopes.split(",").map((s) => s.trim()).filter(Boolean);
              const res = await fetch("/api/admin-platform/connectors", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  name: newName.trim(),
                  kind: newKind,
                  status: newStatus,
                  scopes,
                  docsUrl: newDocsUrl.trim() || undefined,
                  reason: newReason.trim(),
                }),
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error?.message ?? "Failed to create connector");
              const c = data.connector;
              setRows((current) => [
                ...current,
                {
                  id: c.id,
                  name: c.name,
                  kind: c.kind,
                  scopes: Array.isArray(c.scopes) ? c.scopes : [],
                  status: c.status === "ga" ? "certified" : c.status === "preview" ? "preview" : "disabled",
                  partnerRef: c.partnerRef ?? "—",
                  docsUrl: c.docsUrl ?? "",
                  authFailureRate: 0,
                  lastSync: "—",
                  enabledTenants: 0,
                  errorSamples: [],
                  certification: [],
                },
              ]);
              announce(`${c.name} added to catalogue. Audit event recorded.`);
              setAdding(false);
              setNewName("");
              setNewReason("");
              setNewDocsUrl("");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Failed to create connector");
            } finally {
              setSaving(false);
            }
          }}>{saving ? "Adding…" : "Add connector"}</Button>
        </div>
      </Dialog>

      <Notice message={notice} />
    </>
  );
}
