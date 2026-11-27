"use client";
import * as React from "react";

export default function GroupsPage() {
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => {
    fetch("/api/admin/groups", { credentials: "include" })
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);
  if (loading) return <p className="text-meta">Loading…</p>;
  const groups = data?.groups ?? (Array.isArray(data) ? data : []);
  return (
    <div>
      <h1 className="text-[22px] font-semibold text-ink mb-16">Groups</h1>
      <div className="border border-line rounded-10 overflow-hidden bg-white">
        <table className="w-full text-[13.5px]">
          <thead>
            <tr className="h-[38px] border-b border-line bg-fill text-[11.5px] text-meta font-medium">
              <th className="text-left px-12">Name</th>
              <th className="text-left px-12">Source</th>
              <th className="text-left px-12">Members</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g: any) => (
              <tr key={g.id} className="h-[46px] border-b border-line last:border-b-0 hover:bg-hover-ghost-bg">
                <td className="px-12 text-ink">{g.name}</td>
                <td className="px-12 text-ink2">{g.source ?? "local"}</td>
                <td className="px-12 text-faint text-[11.5px]">{g.member_count ?? "—"}</td>
              </tr>
            ))}
            {groups.length === 0 && (
              <tr><td colSpan={3} className="px-12 py-16 text-meta text-center">No groups.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}