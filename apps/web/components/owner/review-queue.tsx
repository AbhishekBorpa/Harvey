"use client";

import { useMemo, useState } from "react";
import { Notice } from "@/components/owner/notice";
import { OverflowMenu } from "@/components/owner/overflow-menu";
import { ReasonDialog } from "@/components/owner/reason-dialog";
import { StatusPill } from "@/components/owner/status-pill";
import { formatDateTime } from "@/lib/owner/format";
import type { ReviewItem, ReviewStatus } from "@/lib/owner/types";

const statusTone: Record<ReviewStatus, { label: string; tone: "amber" | "green" | "red" }> = {
  pending: { label: "Pending", tone: "amber" },
  approved: { label: "Approved", tone: "green" },
  rejected: { label: "Rejected", tone: "red" },
};

type Pending = { kind: "approve" | "reject"; item: ReviewItem } | null;

export function ReviewQueue({ initialRows = [] }: { initialRows?: ReviewItem[] }) {
  const [rows, setRows] = useState(initialRows);
  const [status, setStatus] = useState("all");
  const [pending, setPending] = useState<Pending>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const target = pending;

  const visible = useMemo(() => rows.filter((row) => status === "all" || row.status === status), [rows, status]);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  return (
    <>
      <div className="ad-filter-bar">
        <select className="ad-filter-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <span className="text-[11.5px] text-meta">
          Approval shares an item firm-wide. It never grants access to a
          submitting tenant&apos;s documents.
        </span>
      </div>

      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Item</th>
              <th className="ad-th">Kind</th>
              <th className="ad-th">Submitted by</th>
              <th className="ad-th">Tenant</th>
              <th className="ad-th">Flag reason</th>
              <th className="ad-th">Status</th>
              <th className="ad-th"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr><td className="ad-td" colSpan={7}>Nothing in this queue.</td></tr>
            ) : visible.map((row) => (
              <tr key={row.id} className="ad-tr">
                <td className="ad-td"><span className="ad-identity">{row.name}</span><div className="ad-meta-line">{row.id} · {formatDateTime(row.submittedAt)}</div></td>
                <td className="ad-td">{row.kind}</td>
                <td className="ad-td">{row.submittedBy}</td>
                <td className="ad-td">{row.tenant}</td>
                <td className="ad-td">{row.flagReason}</td>
                <td className="ad-td"><StatusPill label={statusTone[row.status].label} tone={statusTone[row.status].tone} /></td>
                <td className="ad-td">
                  {row.status === "pending" ? (
                    <OverflowMenu label={`Actions for ${row.name}`} actions={[
                      { label: "Approve", onSelect: () => setPending({ kind: "approve", item: row }) },
                      { label: "Reject", onSelect: () => setPending({ kind: "reject", item: row }), destructive: true },
                    ]} />
                  ) : (
                    <span className="text-[11.5px] text-meta">Decided</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ad-table-footer">
        <span>Showing {visible.length} of {rows.length} submissions</span>
        <span>{rows.filter((row) => row.status === "pending").length} pending</span>
      </div>

      <ReasonDialog
        open={target !== null}
        onClose={() => setPending(null)}
        title={!target ? "" : target.kind === "approve" ? `Approve ${target.item.name}` : `Reject ${target.item.name}`}
        description={
          !target ? "" :
          target.kind === "approve"
            ? `Share ${target.item.name} firm-wide? The item is published to the library; the submitting tenant's content stays private.`
            : `Reject ${target.item.name}? The submitter keeps their local copy but it cannot be shared.`
        }
        confirmLabel={!target ? "Confirm" : target.kind === "approve" ? "Approve & publish" : "Reject"}
        onConfirm={() => {
          if (!target) return;
          const nextStatus: ReviewStatus = target.kind === "approve" ? "approved" : "rejected";
          fetch("/api/admin-platform/content-review", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: target.item.id, decision: nextStatus, reason: `${target.item.name} ${nextStatus}` }),
          }).then(async (response) => {
            if (!response.ok) {
              const body = await response.json().catch(() => null);
              announce(body?.error?.message ?? "Review action failed.");
              return;
            }
            setRows((current) => current.map((row) => row.id === target.item.id ? { ...row, status: nextStatus } : row));
            announce(`${target.item.name} ${nextStatus}. Audit event recorded.`);
            setPending(null);
          });
        }}
      />

      <Notice message={notice} />
    </>
  );
}