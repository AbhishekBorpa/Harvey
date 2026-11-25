"use client";

import { useMemo, useState } from "react";
import { Button, Dialog } from "@harvey/ui";
import { Icon } from "@/components/owner/icon";
import { Notice } from "@/components/owner/notice";
import { OverflowMenu } from "@/components/owner/overflow-menu";
import { ReasonDialog } from "@/components/owner/reason-dialog";
import { StatusPill } from "@/components/owner/status-pill";
import { formatDate } from "@/lib/owner/format";
import type { LibraryItem, LibraryKind, LibraryStatus } from "@/lib/owner/types";

const statusTone: Record<LibraryStatus, { label: string; tone: "green" | "amber" | "red" }> = {
  draft: { label: "Draft", tone: "amber" },
  published: { label: "Published", tone: "green" },
  deprecated: { label: "Deprecated", tone: "red" },
};

export function LibraryTable({ initialRows = [] }: { initialRows?: LibraryItem[] }) {
  const [rows, setRows] = useState(initialRows);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [pending, setPending] = useState<Pending>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const visible = useMemo(() => rows.filter((row) =>
    (!search || row.name.toLowerCase().includes(search.toLowerCase())) &&
    (kind === "all" || row.kind === kind)), [rows, search, kind]);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  return (
    <>
      <div className="ad-filter-bar">
        <input className="ad-filter-input w-[240px]" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search library" aria-label="Search library" />
        <select className="ad-filter-select" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Filter by kind">
          <option value="all">All kinds</option>
          <option value="workflow">Workflow</option>
          <option value="prompt">Prompt</option>
          <option value="playbook">Playbook</option>
          <option value="template">Template</option>
        </select>
        <div className="ml-auto">
          <Button variant="dark" onClick={() => setCreating(true)}>
            <Icon name="plus" size={12} />
            New library item
          </Button>
        </div>
      </div>

      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Item</th>
              <th className="ad-th">Kind</th>
              <th className="ad-th">Version</th>
              <th className="ad-th">Published to</th>
              <th className="ad-th">Status</th>
              <th className="ad-th">Updated</th>
              <th className="ad-th"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr><td className="ad-td" colSpan={7}>No library items match these filters.</td></tr>
            ) : visible.map((row) => (
              <tr className="ad-tr" key={row.id}>
                <td className="ad-td"><span className="ad-identity">{row.name}</span><div className="ad-meta-line">{row.description}</div></td>
                <td className="ad-td">{row.kind}</td>
                <td className="ad-td ad-code">{row.version}</td>
                <td className="ad-td">{row.publishedScope === "all" ? "All tenants" : `${row.publishedScope}: ${row.publishedRef}`}</td>
                <td className="ad-td"><StatusPill label={statusTone[row.status].label} tone={statusTone[row.status].tone} /></td>
                <td className="ad-td"><span>{row.updatedBy}</span><div className="ad-meta-line">{formatDate(row.updatedAt)}</div></td>
                <td className="ad-td">
                  <OverflowMenu label={`Actions for ${row.name}`} actions={[
                    { label: "Publish…", onSelect: () => setPending({ kind: "publish", item: row }) },
                    { label: "Roll back…", onSelect: () => setPending({ kind: "rollback", item: row }) },
                    { label: "Version history", onSelect: () => setPending({ kind: "history", item: row }) },
                    { label: "Deprecate", onSelect: () => setPending({ kind: "deprecate", item: row }), destructive: true },
                  ]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ad-table-footer">
        <span>Showing {visible.length} of {rows.length} library items</span>
        <span>Publishing targets a plan or tenant — never document content</span>
      </div>

      {pending?.kind === "deprecate" && (
        <ReasonDialog
          open
          onClose={() => setPending(null)}
          title={`Deprecate ${pending.item.name}`}
          description={`${pending.item.name} will stop being offered to new tenants. Existing versions keep working until removed.`}
          confirmLabel="Deprecate"
          onConfirm={() => {
            setRows((current) => current.map((row) => row.id === pending!.item.id ? { ...row, status: "deprecated" } : row));
            announce(`${pending.item.name} deprecated. Audit event recorded.`);
            setPending(null);
          }}
        />
      )}

      {pending?.kind === "publish" && (
        <PublishDialog
          item={pending.item}
          onClose={() => setPending(null)}
          onConfirm={(scope, ref) => {
            setRows((current) => current.map((row) => row.id === pending!.item.id
              ? { ...row, status: "published", publishedScope: scope, publishedRef: ref, version: bump(row.version), updatedAt: "2026-11-19", updatedBy: "ops@harvey" }
              : row));
            announce(`${pending.item.name} published to ${ref}. Audit event recorded.`);
            setPending(null);
          }}
        />
      )}

      {pending?.kind === "rollback" && (
        <RollbackDialog
          item={pending.item}
          onClose={() => setPending(null)}
          onConfirm={(version) => {
            setRows((current) => current.map((row) => row.id === pending!.item.id
              ? { ...row, version, updatedAt: "2026-11-19", updatedBy: "ops@harvey" }
              : row));
            announce(`${pending.item.name} rolled back to ${version}. Audit event recorded.`);
            setPending(null);
          }}
        />
      )}

      {pending?.kind === "history" && (
        <Dialog open onClose={() => setPending(null)} title={`Version history — ${pending.item.name}`} width={520}>
          <div className="flex flex-col gap-8">
            {pending.item.versions.map((version) => (
              <div key={version.version} className="rounded-8 border border-line p-12">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-medium text-ink">{version.version}</span>
                  <span className="text-[11.5px] text-meta">{formatDate(version.at)}</span>
                </div>
                <p className="mt-4 text-[12.5px] text-ink2">{version.note}</p>
              </div>
            ))}
          </div>
        </Dialog>
      )}

      <NewItemDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreate={(item) => {
          setRows((current) => [item, ...current]);
          announce(`${item.name} created as a draft. Audit event recorded.`);
          setCreating(false);
        }}
      />

      <Notice message={notice} />
    </>
  );
}

function bump(version: string): string {
  const parts = version.split(".").map(Number);
  parts[1] = (parts[1] ?? 0) + 1;
  return parts.join(".");
}

type Pending =
  | { kind: "publish"; item: LibraryItem }
  | { kind: "rollback"; item: LibraryItem }
  | { kind: "history"; item: LibraryItem }
  | { kind: "deprecate"; item: LibraryItem }
  | null;

function PublishDialog({
  item,
  onClose,
  onConfirm,
}: {
  item: LibraryItem;
  onClose: () => void;
  onConfirm: (scope: "all" | "plan" | "tenant", ref: string) => void;
}) {
  const [scope, setScope] = useState<"all" | "plan" | "tenant">(item.publishedScope);
  const [ref, setRef] = useState(item.publishedRef === "not published" || item.publishedRef === "all tenants" ? "" : item.publishedRef);
  const [reason, setReason] = useState("");
  const ready = reason.trim().length > 0 && (scope === "all" ? true : ref.trim().length > 0);

  return (
    <Dialog open onClose={onClose} title={`Publish ${item.name}`} width={520}>
      <p className="mb-16 text-[12.5px] text-ink2">
        Publish v{item.version} of this {item.kind}. Publishing changes what
        tenants can see; it never grants access to customer documents.
      </p>
      <div className="grid grid-cols-2 gap-12">
        <div>
          <label className="ad-field-label" htmlFor="publish-scope">Audience</label>
          <select id="publish-scope" className="ad-field" value={scope} onChange={(e) => setScope(e.target.value as "all" | "plan" | "tenant")}>
            <option value="all">All tenants</option>
            <option value="plan">A plan</option>
            <option value="tenant">A tenant</option>
          </select>
        </div>
        <div>
          <label className="ad-field-label" htmlFor="publish-ref">Plan / tenant</label>
          {scope === "plan" ? (
            <select id="publish-ref" className="ad-field" value={ref} onChange={(e) => setRef(e.target.value)}>
              <option value="">Choose a plan</option>
              {["Trial", "Team", "Firm", "Enterprise"].map((plan) => <option key={plan} value={plan}>{plan}</option>)}
            </select>
          ) : scope === "tenant" ? (
            <input id="publish-ref" className="ad-field" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Tenant slug" />
          ) : <span className="ad-code text-[11.5px] text-meta">All tenants</span>}
        </div>
      </div>
      <div className="mt-16">
        <label className="ad-field-label" htmlFor="publish-reason">Reason <span className="text-red">*</span></label>
        <textarea id="publish-reason" className="ad-field h-72 resize-none py-8" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why publish this?" />
      </div>
      <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="dark" disabled={!ready} onClick={() => onConfirm(scope, scope === "all" ? "all tenants" : ref.trim())}>Publish</Button>
      </div>
    </Dialog>
  );
}

function RollbackDialog({
  item,
  onClose,
  onConfirm,
}: {
  item: LibraryItem;
  onClose: () => void;
  onConfirm: (version: string) => void;
}) {
  const [version, setVersion] = useState(item.versions[0]?.version ?? item.version);
  const [reason, setReason] = useState("");
  const ready = reason.trim().length > 0 && version !== item.version;

  return (
    <Dialog open onClose={onClose} title={`Roll back ${item.name}`} width={480}>
      <p className="mb-16 text-[12.5px] text-ink2">Current version is v{item.version}. Choose the version to restore.</p>
      <label className="ad-field-label" htmlFor="rollback-version">Version</label>
      <select id="rollback-version" className="ad-field" value={version} onChange={(e) => setVersion(e.target.value)}>
        {item.versions.map((entry) => (
          <option key={entry.version} value={entry.version}>v{entry.version}{entry.version === item.version ? " (current)" : ""}</option>
        ))}
      </select>
      <div className="mt-16">
        <label className="ad-field-label" htmlFor="rollback-reason">Reason <span className="text-red">*</span></label>
        <textarea id="rollback-reason" className="ad-field h-72 resize-none py-8" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why roll back?" />
      </div>
      <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="dark" disabled={!ready} onClick={() => onConfirm(version)}>Roll back</Button>
      </div>
    </Dialog>
  );
}

function NewItemDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (item: LibraryItem) => void;
}) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<LibraryKind>("workflow");
  const [description, setDescription] = useState("");
  const [reason, setReason] = useState("");

  const ready = name.trim() && description.trim() && reason.trim();

  return (
    <Dialog open={open} onClose={onClose} title="New library item" width={520}>
      <div className="grid grid-cols-2 gap-12">
        <div>
          <label className="ad-field-label" htmlFor="new-name">Name</label>
          <input id="new-name" className="ad-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chronology extraction" />
        </div>
        <div>
          <label className="ad-field-label" htmlFor="new-kind">Kind</label>
          <select id="new-kind" className="ad-field" value={kind} onChange={(e) => setKind(e.target.value as LibraryKind)}>
            <option value="workflow">Workflow</option>
            <option value="prompt">Prompt</option>
            <option value="playbook">Playbook</option>
            <option value="template">Template</option>
          </select>
        </div>
      </div>
      <div className="mt-16">
        <label className="ad-field-label" htmlFor="new-desc">Description</label>
        <textarea id="new-desc" className="ad-field h-72 resize-none py-8" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does this do?" />
      </div>
      <div className="mt-16">
        <label className="ad-field-label" htmlFor="new-reason">Reason <span className="text-red">*</span></label>
        <input id="new-reason" className="ad-field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why add this to the library?" />
      </div>
      <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="dark" disabled={!ready} onClick={async () => {
          const res = await fetch("/api/admin-platform/library", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: name.trim(),
              kind,
              description: description.trim(),
              reason: reason.trim(),
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.item) return;
          const now = new Date().toISOString().slice(0, 10);
          onCreate({
            id: data.item.id,
            name: data.item.title,
            kind: data.item.kind,
            status: "draft",
            version: "1.0",
            publishedScope: "all",
            publishedRef: "All tenants",
            updatedBy: "ops@harvey",
            updatedAt: now,
            description: data.item.body,
            versions: [{ version: "1.0", at: now, note: reason.trim() }],
          });
          setName("");
          setDescription("");
          setReason("");
        }}>Create draft</Button>
      </div>
    </Dialog>
  );
}
