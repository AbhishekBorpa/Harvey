"use client";

import { useState } from "react";
import { Button, Dialog } from "@harvey/ui";
import { Notice } from "@/components/owner/notice";
import { OverflowMenu } from "@/components/owner/overflow-menu";
import { StatusPill } from "@/components/owner/status-pill";
import { formatMoney } from "@/lib/owner/format";
import type { SpendRow } from "@/lib/owner/types";

export function SpendTable({ initialRows = [] }: { initialRows?: SpendRow[] }) {
  const [rows, setRows] = useState(initialRows);
  const [editing, setEditing] = useState<SpendRow | null>(null);
  const [cap, setCap] = useState("");
  const [reason, setReason] = useState("");
  const [approver, setApprover] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const newCap = Number(cap.replace(/[^0-9.]/g, ""));
  const needsApproval = editing ? newCap > editing.cap * 2 : false;
  const ready = newCap > 0 && reason.trim().length > 0 && (!needsApproval || approver.trim().length > 0);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  return (
    <>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Tenant</th>
              <th className="ad-th">Plan</th>
              <th className="ad-th ad-th-num">Spend 30d</th>
              <th className="ad-th ad-th-num">Cap</th>
              <th className="ad-th ad-th-num">30d forecast</th>
              <th className="ad-th">Against cap</th>
              <th className="ad-th">Signal</th>
              <th className="ad-th"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const percent = row.cap ? Math.min(100, Math.round((row.spent / row.cap) * 100)) : 0;
              const width = percent >= 90 ? "w-full" : percent >= 70 ? "w-3/4" : percent >= 40 ? "w-1/2" : "w-1/4";
              return (
                <tr key={row.tenantId} className={`ad-tr ${row.anomaly ? "ad-row-alert" : ""}`}>
                  <td className="ad-td"><span className="ad-identity">{row.tenantName}</span></td>
                  <td className="ad-td">{row.plan}</td>
                  <td className="ad-td ad-td-num">{formatMoney(row.spent)}</td>
                  <td className="ad-td ad-td-num">{formatMoney(row.cap)}</td>
                  <td className="ad-td ad-td-num">{formatMoney(row.forecast)}</td>
                  <td className="ad-td">
                    <span className="flex items-center gap-8">
                      <span className="h-8 w-[70px] rounded-6 bg-fill"><span className={`block h-8 rounded-6 ${width} ${percent >= 90 ? "bg-red" : "bg-green"}`} /></span>
                      <span className="ad-td-num text-[11.5px] text-meta">{percent}%</span>
                    </span>
                  </td>
                  <td className="ad-td">
                    {row.anomaly ? <StatusPill label="Anomaly" tone="red" /> : percent >= 90 ? <StatusPill label="Near cap" tone="amber" /> : <StatusPill label="Normal" tone="green" />}
                  </td>
                  <td className="ad-td">
                    <OverflowMenu
                      label={`Actions for ${row.tenantName}`}
                      actions={[{
                        label: "Raise cap…",
                        onSelect: () => { setEditing(row); setCap(String(row.cap)); setReason(""); setApprover(""); },
                      }]}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="ad-table-footer">
        <span>Showing {rows.length} of {rows.length} tenants</span>
        <span>Warning at 80% · hard stop at 100% of cap</span>
      </div>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? `Raise spend cap — ${editing.tenantName}` : "Raise spend cap"}
        width={520}
      >
        <div className="grid grid-cols-2 gap-12">
          <div>
            <label className="ad-field-label" htmlFor="spend-cap">New monthly cap (USD)</label>
            <input id="spend-cap" className="ad-field" value={cap} onChange={(event) => setCap(event.target.value)} inputMode="numeric" />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="spend-reason">Reason <span className="text-red">*</span></label>
            <input id="spend-reason" className="ad-field" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Why raise the cap?" />
          </div>
        </div>
        {needsApproval && (
          <div className="mt-16">
            <label className="ad-field-label" htmlFor="spend-approver">Second approver email <span className="text-red">*</span></label>
            <input id="spend-approver" type="email" className="ad-field" value={approver} onChange={(event) => setApprover(event.target.value)} placeholder="approver@harvey" />
            <p className="mt-6 text-[11.5px] text-meta">
              A cap increase above 2× requires two-person approval.
            </p>
          </div>
        )}
        <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
          <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
          <Button
            variant="dark"
            disabled={!ready}
            onClick={() => {
              if (!editing) return;
              fetch("/api/admin-platform/spend-caps", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tenantId: editing.tenantId, cap: newCap, reason: reason.trim() }),
              }).then(async (response) => {
                if (!response.ok) {
                  const body = await response.json().catch(() => null);
                  announce(body?.error?.message ?? "Spend cap update failed.");
                  return;
                }
                setRows((current) => current.map((row) => row.tenantId === editing.tenantId ? { ...row, cap: newCap } : row));
                announce(`Cap for ${editing.tenantName} ${needsApproval ? "queued for second approval" : "raised"}. Audit event recorded.`);
                setEditing(null);
              });
            }}
          >
            {needsApproval ? "Queue for approval" : "Raise cap"}
          </Button>
        </div>
      </Dialog>

      <Notice message={notice} />
    </>
  );
}