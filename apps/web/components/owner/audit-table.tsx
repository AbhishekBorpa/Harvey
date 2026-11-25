"use client";

import { useMemo, useState } from "react";
import type { AdminAuditEvent } from "@/lib/owner/types";
import { formatDateTime } from "@/lib/owner/format";

export function AuditTable({ initialRows = [] }: { initialRows?: AdminAuditEvent[] }) {
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const [target, setTarget] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rows = useMemo(() => {
    return initialRows.filter((event) => {
      const matches = (value: string, query: string) =>
        !query || value.toLowerCase().includes(query.toLowerCase());
      const inRange =
        (!from || event.createdAt.slice(0, 10) >= from) &&
        (!to || event.createdAt.slice(0, 10) <= to);
      return (
        matches(event.actor, actor) &&
        matches(event.action, action) &&
        matches(event.target, target) &&
        inRange
      );
    });
  }, [initialRows, actor, action, target, from, to]);

  return (
    <>
      <div className="ad-filter-bar">
        <input className="ad-filter-input w-[180px]" value={actor} onChange={(e) => setActor(e.target.value)} placeholder="Actor" aria-label="Filter by actor" />
        <input className="ad-filter-input w-[180px]" value={action} onChange={(e) => setAction(e.target.value)} placeholder="Action" aria-label="Filter by action" />
        <input className="ad-filter-input w-[200px]" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Target" aria-label="Filter by target" />
        <input className="ad-filter-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <span className="text-[11.5px] text-faint">to</span>
        <input className="ad-filter-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
      </div>

      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">When</th>
              <th className="ad-th">Actor</th>
              <th className="ad-th">Action</th>
              <th className="ad-th">Target</th>
              <th className="ad-th">Reason</th>
              <th className="ad-th">Trace id</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="ad-td" colSpan={6}>
                  <div className="py-16 text-center text-[12.5px] text-ink2">
                    No admin actions match these filters.
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((event) => (
                <tr className="ad-tr" key={event.id}>
                  <td className="ad-td">{formatDateTime(event.createdAt)}</td>
                  <td className="ad-td"><span className="ad-identity">{event.actor}</span></td>
                  <td className="ad-td"><span className="ad-code">{event.action}</span></td>
                  <td className="ad-td">{event.target}</td>
                  <td className="ad-td">{event.reason}</td>
                  <td className="ad-td"><span className="ad-code">{event.traceId}</span></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="ad-table-footer">
        <span>Showing {rows.length} of {initialRows.length} admin actions</span>
        <span>Append-only · separate from tenant audit_event</span>
      </div>
    </>
  );
}
