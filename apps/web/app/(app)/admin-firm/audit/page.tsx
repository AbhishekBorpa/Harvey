"use client";
import * as React from "react";

export default function AuditPage() {
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => {
    fetch("/api/admin/audit", { credentials: "include" })
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);
  if (loading) return <p className="text-meta">Loading…</p>;
  const events = data?.events ?? (Array.isArray(data) ? data : []);
  return (
    <div>
      <h1 className="text-[22px] font-semibold text-ink mb-16">Audit log</h1>
      <div className="border border-line rounded-10 overflow-hidden bg-white">
        <table className="w-full text-[13.5px]">
          <thead>
            <tr className="h-[38px] border-b border-line bg-fill text-[11.5px] text-meta font-medium">
              <th className="text-left px-12">Action</th>
              <th className="text-left px-12">Actor</th>
              <th className="text-left px-12">Resource</th>
              <th className="text-left px-12">When</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e: any, i: number) => (
              <tr key={e.id ?? i} className="h-[46px] border-b border-line last:border-b-0 hover:bg-hover-ghost-bg">
                <td className="px-12 text-ink">{e.action}</td>
                <td className="px-12 text-ink2">{e.actor_id ?? e.actorId ?? "—"}</td>
                <td className="px-12 text-faint text-[11.5px]">{e.resource_type ?? e.resourceType} {e.resource_id ?? e.resourceId}</td>
                <td className="px-12 text-faint text-[11.5px]">{e.created_at ? new Date(e.created_at).toLocaleString() : "—"}</td>
              </tr>
            ))}
            {events.length === 0 && (
              <tr><td colSpan={4} className="px-12 py-16 text-meta text-center">No audit events.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}