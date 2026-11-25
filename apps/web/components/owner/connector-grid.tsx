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
  const [newReason, setNewReason] = useState("");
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
              <Link href={`/connectors/${connector.id}`} className="ad-link mt-12 inline-block text-[12px]">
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
        onConfirm={() => {
          if (!disableTarget) return;
          setRows((current) => current.map((row) => row.id === disableTarget.id ? { ...row, status: "disabled" } : row));
          announce(`${disableTarget.name} disabled globally. Audit event recorded.`);
        }}
      />

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add connector" width={480}>
        <label className="ad-field-label" htmlFor="connector-name">Connector name</label>
        <input id="connector-name" className="ad-field" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. iManage" />
        <div className="mt-16">
          <label className="ad-field-label" htmlFor="connector-reason">Reason <span className="text-red">*</span></label>
          <textarea id="connector-reason" className="ad-field h-72 resize-none py-8" value={newReason} onChange={(e) => setNewReason(e.target.value)} placeholder="Why add this connector?" />
        </div>
        <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
          <Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          <Button variant="dark" disabled={!newName.trim() || !newReason.trim()} onClick={() => {
            announce(`${newName.trim()} queued for catalogue review. Audit event recorded.`);
            setAdding(false);
            setNewName("");
            setNewReason("");
          }}>Queue connector</Button>
        </div>
      </Dialog>

      <Notice message={notice} />
    </>
  );
}
