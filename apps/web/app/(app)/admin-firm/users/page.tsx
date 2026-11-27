"use client";
import * as React from "react";

export default function UsersPage() {
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => {
    fetch("/api/admin/users", { credentials: "include" })
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);
  const users = data?.users ?? (Array.isArray(data) ? data : []);
  console.log("RENDER loading=", loading, "data=", !!data, "users=", users.length);
  if (loading) return <p className="text-meta">Loading…</p>;
  return (
    <div>
      <h1 className="text-[22px] font-semibold text-ink mb-16">Users</h1>
      <div className="border border-line rounded-10 overflow-hidden bg-white">
        <table className="w-full text-[13.5px]">
          <thead>
            <tr className="h-[38px] border-b border-line bg-fill text-[11.5px] text-meta font-medium">
              <th className="text-left px-12">Email</th>
              <th className="text-left px-12">Name</th>
              <th className="text-left px-12">Status</th>
              <th className="text-left px-12">Created</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u: any) => (
              <tr key={u.id} className="h-[46px] border-b border-line last:border-b-0 hover:bg-hover-ghost-bg">
                <td className="px-12 text-ink">{u.email}</td>
                <td className="px-12 text-ink2">{u.name}</td>
                <td className="px-12">
                  <span className={`text-[11.5px] ${u.status === "active" ? "text-green" : "text-meta"}`}>{u.status}</span>
                </td>
                <td className="px-12 text-faint text-[11.5px]">{new Date(u.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}