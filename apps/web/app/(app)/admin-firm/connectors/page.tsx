"use client";
import * as React from "react";

export default function ConnectorsPage() {
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => {
    fetch("/api/admin/connectors", { credentials: "include" })
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);
  if (loading) return <p className="text-meta">Loading…</p>;
  const connectors = data?.connectors ?? (Array.isArray(data) ? data : []);
  return (
    <div>
      <h1 className="text-[22px] font-semibold text-ink mb-16">Connectors</h1>
      <div className="border border-line rounded-10 overflow-hidden bg-white">
        <table className="w-full text-[13.5px]">
          <thead>
            <tr className="h-[38px] border-b border-line bg-fill text-[11.5px] text-meta font-medium">
              <th className="text-left px-12">Name</th>
              <th className="text-left px-12">Kind</th>
              <th className="text-left px-12">Status</th>
              <th className="text-left px-12">Enabled</th>
            </tr>
          </thead>
          <tbody>
            {connectors.map((c: any) => (
              <tr key={c.id} className="h-[46px] border-b border-line last:border-b-0 hover:bg-hover-ghost-bg">
                <td className="px-12 text-ink">{c.name}</td>
                <td className="px-12 text-ink2">{c.kind}</td>
                <td className="px-12 text-faint text-[11.5px]">{c.status}</td>
                <td className="px-12">
                  <span className={`text-[11.5px] ${c.globalEnabled ? "text-green" : "text-meta"}`}>
                    {c.globalEnabled ? "Yes" : "No"}
                  </span>
                </td>
              </tr>
            ))}
            {connectors.length === 0 && (
              <tr><td colSpan={4} className="px-12 py-16 text-meta text-center">No connectors.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}