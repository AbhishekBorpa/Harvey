"use client";

import { useEffect, useState } from "react";
import { Button, Dialog } from "@harvey/ui";
import { Notice } from "@/components/owner/notice";
import { StatusPill } from "@/components/owner/status-pill";
import { formatDateTime } from "@/lib/owner/format";
import type { SupportSession } from "@/lib/owner/types";

const statusTone = {
  pending: { label: "Awaiting approval", tone: "amber" as const },
  active: { label: "Active", tone: "green" as const },
  expired: { label: "Expired", tone: "neutral" as const },
  denied: { label: "Denied", tone: "red" as const },
};

function remaining(expiresAt: string, now: number | null): string {
  if (now === null) return "—";
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return "expired";
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  return `${hours}h ${minutes}m remaining`;
}

export function SupportSessions({
  initialSessions = [],
  initialTenants = [],
}: {
  initialSessions?: SupportSession[];
  initialTenants?: Array<{ id: string; name: string }>;
}) {
  const [sessions, setSessions] = useState(initialSessions);
  const [now, setNow] = useState<number | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [tenantId, setTenantId] = useState(initialTenants[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [scope, setScope] = useState<"read" | "full">("read");
  const [duration, setDuration] = useState("2");
  const [approver, setApprover] = useState("");
  const [breakGlass, setBreakGlass] = useState(false);
  const [postNote, setPostNote] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const hours = Math.min(4, Math.max(1, Number(duration) || 1));
  const needsSecondApprover = scope === "full" || breakGlass;
  const ready = reason.trim().length > 0 && (!needsSecondApprover || approver.trim().length > 0) && (!breakGlass || postNote.trim().length > 0);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  const active = sessions.filter((session) => session.status === "active");
  const history = sessions.filter((session) => session.status !== "active");

  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Support sessions</h1>
          <p className="ad-subtitle">
            Audited, time-boxed access. A customer admin approves in their own
            console — no approval, no access.
          </p>
        </div>
        <Button variant="dark" onClick={() => setRequesting(true)}>Request access</Button>
      </div>

      <h2 className="ad-section-head mt-0">Active sessions</h2>
      {active.length === 0 ? (
        <div className="border-y border-line py-24 text-[13.5px] text-ink2">
          No active support sessions.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-12">
          {active.map((session) => (
            <div className="ad-kv-card" key={session.id}>
              <div className="flex items-center justify-between gap-8">
                <span className="text-[12.5px] font-semibold text-ink">{session.tenant}</span>
                <StatusPill label="Active" tone="green" />
              </div>
              <div className="ad-meta-line">{session.id} · {session.scope === "read" ? "read-only" : "full"} scope</div>
              <p className="mt-12 text-[12.5px] text-ink2">{session.reason}</p>
              <div className="ad-kv-row mt-12">
                <span className="ad-kv-key">Expires</span>
                <span className="ad-kv-value">{remaining(session.expiresAt, now)}</span>
              </div>
              <div className="ad-kv-row">
                <span className="ad-kv-key">Approved by</span>
                <span className="ad-kv-value">{session.approvedBy ?? "—"}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 className="ad-section-head">Request history</h2>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Session</th>
              <th className="ad-th">Tenant</th>
              <th className="ad-th">Scope</th>
              <th className="ad-th">Reason</th>
              <th className="ad-th">Requested by</th>
              <th className="ad-th">Approved by</th>
              <th className="ad-th">Status</th>
            </tr>
          </thead>
          <tbody>
            {history.map((session) => (
              <tr className="ad-tr" key={session.id}>
                <td className="ad-td"><span className="ad-identity">{session.id}</span><div className="ad-meta-line">{formatDateTime(session.expiresAt)}</div></td>
                <td className="ad-td">{session.tenant}</td>
                <td className="ad-td">{session.scope === "read" ? "Read-only" : "Full"}</td>
                <td className="ad-td">{session.reason}</td>
                <td className="ad-td">{session.requestedBy}</td>
                <td className="ad-td">{session.approvedBy ?? "—"}</td>
                <td className="ad-td"><StatusPill label={statusTone[session.status].label} tone={statusTone[session.status].tone} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={requesting} onClose={() => setRequesting(false)} title="Request support access" width={560}>
        <div className="grid grid-cols-2 gap-12">
          <div>
            <label className="ad-field-label" htmlFor="support-tenant">Tenant</label>
            <select id="support-tenant" className="ad-field" value={tenantId} onChange={(e) => setTenantId(e.target.value)}>
              {initialTenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}
            </select>
          </div>
          <div>
            <label className="ad-field-label" htmlFor="support-duration">Duration (max 4h)</label>
            <input id="support-duration" type="number" min={1} max={4} className="ad-field" value={duration} onChange={(e) => setDuration(e.target.value)} disabled={breakGlass} />
          </div>
          <div>
            <label className="ad-field-label" htmlFor="support-scope">Scope</label>
            <select id="support-scope" className="ad-field" value={scope} onChange={(e) => setScope(e.target.value as "read" | "full")}>
              <option value="read">Read-only</option>
              <option value="full">Full (needs second approver)</option>
            </select>
          </div>
          <div>
            <label className="ad-field-label" htmlFor="support-approver">Second approver <span className="text-red">*</span></label>
            <input id="support-approver" type="email" className="ad-field" value={approver} onChange={(e) => setApprover(e.target.value)} placeholder={needsSecondApprover ? "approver@harvey" : "not required"} disabled={!needsSecondApprover} />
          </div>
        </div>
        <div className="mt-16">
          <label className="ad-field-label" htmlFor="support-reason">Reason <span className="text-red">*</span></label>
          <textarea id="support-reason" className="ad-field h-72 resize-none py-8" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why do you need access?" />
        </div>
        <label className="mt-16 flex items-start gap-8 text-[12.5px] text-ink2">
          <input type="checkbox" checked={breakGlass} onChange={(e) => setBreakGlass(e.target.checked)} className="mt-3" />
          <span>
            Break-glass (live incident) — 1-hour expiry, two approvers and a
            mandatory post-incident note.
          </span>
        </label>
        {breakGlass && (
          <div className="mt-16">
            <label className="ad-field-label" htmlFor="support-note">Post-incident note <span className="text-red">*</span></label>
            <textarea id="support-note" className="ad-field h-72 resize-none py-8" value={postNote} onChange={(e) => setPostNote(e.target.value)} placeholder="What happened and what was done?" />
          </div>
        )}
        <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
          <Button variant="ghost" onClick={() => setRequesting(false)}>Cancel</Button>
          <Button variant="dark" disabled={!ready} onClick={() => {
            const tenant = initialTenants.find((item) => item.id === tenantId);
            if (!tenant) return;
            const next: SupportSession = {
              id: `SS-${2049 + sessions.length}`,
              tenant: tenant.name,
              requestedBy: "ops@harvey",
              approvedBy: null,
              scope,
              reason: reason.trim(),
              durationHours: breakGlass ? 1 : hours,
              expiresAt: new Date(Date.now() + (breakGlass ? 1 : hours) * 3_600_000).toISOString(),
              status: "pending",
            };
            fetch("/api/admin-platform/support-sessions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ tenantId, scope, reason: reason.trim(), durationHours: breakGlass ? 1 : hours }),
            }).then(async (response) => {
              if (!response.ok) {
                const body = await response.json().catch(() => null);
                announce(body?.error?.message ?? "Support request failed.");
                return;
              }
              setSessions((current) => [next, ...current]);
              announce(`${next.id} requested. Awaiting approval in the customer console.`);
              setRequesting(false);
              setReason("");
              setApprover("");
              setBreakGlass(false);
              setPostNote("");
            });
          }}>Request access</Button>
        </div>
      </Dialog>

      <Notice message={notice} />
    </main>
  );
}