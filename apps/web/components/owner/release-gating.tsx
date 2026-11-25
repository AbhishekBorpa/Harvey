"use client";

import { useState } from "react";
import { Button, Dialog } from "@harvey/ui";
import { Notice } from "@/components/owner/notice";
import { OverflowMenu } from "@/components/owner/overflow-menu";
import { StatusPill } from "@/components/owner/status-pill";
import { formatDate } from "@/lib/owner/format";
import type { ReleaseRow } from "@/lib/owner/types";

type Pending = { kind: "hold" | "release"; row: ReleaseRow } | null;

export function ReleaseGating({ initialRows = [] }: { initialRows?: ReleaseRow[] }) {
  const [rows, setRows] = useState(initialRows);
  const [pending, setPending] = useState<Pending>(null);
  const [target, setTarget] = useState<ReleaseRow | null>(null);
  const [holds, setHolds] = useState("");
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  function open(kind: "hold" | "release", row: ReleaseRow) {
    setPending({ kind, row });
    setTarget(row);
    setHolds("");
    setReason("");
  }

  const holdList = holds.split(",").map((item) => item.trim()).filter(Boolean);
  const ready = reason.trim().length > 0 && (pending?.kind === "release" || holdList.length > 0);

  return (
    <>
      <div className="ad-filter-bar">
        <span className="text-[11.5px] text-meta">
          A gated release is not served to the tenants listed below, regardless
          of rollout percentage.
        </span>
      </div>

      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Release</th>
              <th className="ad-th">Channel</th>
              <th className="ad-th ad-th-num">Rollout</th>
              <th className="ad-th">Held for</th>
              <th className="ad-th">Status</th>
              <th className="ad-th">Updated</th>
              <th className="ad-th"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr className={`ad-tr ${row.status === "gated" ? "ad-row-alert" : ""}`} key={row.id}>
                <td className="ad-td"><span className="ad-identity">{row.version}</span><div className="ad-meta-line">{row.notes}</div></td>
                <td className="ad-td">{row.channel}</td>
                <td className="ad-td ad-td-num">{row.rollout}%</td>
                <td className="ad-td">
                  {row.heldFor.length === 0 ? (
                    <span className="text-meta">—</span>
                  ) : (
                    <span className="flex flex-wrap gap-4">
                      {row.heldFor.map((hold) => (
                        <span key={`${hold.type}-${hold.ref}`} className="rounded-5 border border-amber-pill-border bg-amber-pill-bg px-7 py-3 text-[11px] text-amber">
                          {hold.type}: {hold.ref}
                        </span>
                      ))}
                    </span>
                  )}
                </td>
                <td className="ad-td">
                  <StatusPill label={row.status === "released" ? "Released" : "Gated"} tone={row.status === "released" ? "green" : "amber"} />
                </td>
                <td className="ad-td">{formatDate(row.updatedAt)}</td>
                <td className="ad-td">
                  <OverflowMenu label={`Actions for ${row.version}`} actions={[
                    { label: "Hold…", onSelect: () => open("hold", row) },
                    { label: "Release", onSelect: () => open("release", row) },
                  ]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ad-table-footer">
        <span>Showing {rows.length} of {rows.length} releases</span>
        <span>{rows.filter((row) => row.status === "gated").length} gated</span>
      </div>

      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={pending?.kind === "hold" ? `Hold ${target?.version}` : `Release ${target?.version}`}
        width={480}
      >
        {pending?.kind === "hold" ? (
          <>
            <label className="ad-field-label" htmlFor="hold-refs">Hold for tenants / regions (comma separated)</label>
            <input id="hold-refs" className="ad-field" value={holds} onChange={(e) => setHolds(e.target.value)} placeholder="Northgate Capital, ap-southeast-1" />
            <div className="mt-16">
              <label className="ad-field-label" htmlFor="hold-reason">Reason <span className="text-red">*</span></label>
              <textarea id="hold-reason" className="ad-field h-72 resize-none py-8" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this release held?" />
            </div>
          </>
        ) : (
          <>
            <p className="mb-16 text-[12.5px] text-ink2">
              Release {target?.version} to all remaining tenants and regions?
            </p>
            <label className="ad-field-label" htmlFor="release-reason">Reason <span className="text-red">*</span></label>
            <textarea id="release-reason" className="ad-field h-72 resize-none py-8" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why release now?" />
          </>
        )}
        <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
          <Button variant="ghost" onClick={() => setPending(null)}>Cancel</Button>
          <Button
            variant="dark"
            disabled={!ready}
            onClick={() => {
              if (!pending || !target) return;
              const parsed: ReleaseRow["heldFor"] = pending.kind === "hold"
                ? holdList.map((ref) => ({ type: /^(eu|us|ap)-/.test(ref) ? "region" as const : "tenant" as const, ref }))
                : [];
              fetch("/api/admin-platform/release-gates", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: target.id, action: pending.kind, heldFor: parsed, reason: reason.trim() }),
              }).then(async (response) => {
                if (!response.ok) {
                  const body = await response.json().catch(() => null);
                  announce(body?.error?.message ?? "Release action failed.");
                  return;
                }
              if (pending.kind === "hold") {
                setRows((current) => current.map((row) => row.id === target.id
                  ? { ...row, status: "gated", heldFor: parsed, updatedAt: "2026-11-19", notes: reason.trim() }
                  : row));
                announce(`${target.version} held for ${parsed.length} tenant(s)/region(s).`);
              } else {
                setRows((current) => current.map((row) => row.id === target.id
                  ? { ...row, status: "released", heldFor: [], rollout: 100, updatedAt: "2026-11-19", notes: reason.trim() }
                  : row));
                announce(`${target.version} released. Audit event recorded.`);
              }
              setPending(null);
              });
            }}
          >
            {pending?.kind === "hold" ? "Hold release" : "Release"}
          </Button>
        </div>
      </Dialog>

      <Notice message={notice} />
    </>
  );
}