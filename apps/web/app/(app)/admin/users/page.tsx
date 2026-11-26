"use client";

import * as React from "react";

type User = { id: string; email: string; name: string; status: string; role: string; created_at: string };

export default function AdminUsersPage() {
  const [users, setUsers] = React.useState<User[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/users", { credentials: "include" })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error?.message || "Failed to load users");
        setUsers(data.users ?? []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Users</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Who is in the workspace, what they can do, and whether they can get in.</p>
        </div>
      </div>

      {loading && <p className="mt-24 text-[13.5px] text-meta">Loading users…</p>}
      {error && <p className="mt-24 text-[13.5px] text-red">{error}</p>}
      {!loading && !error && users.length === 0 && <p className="mt-24 text-[13.5px] text-meta">No users yet.</p>}

      {!loading && !error && users.length > 0 && (
        <div className="border border-line rounded-10 overflow-hidden mt-24">
          <table className="w-full border-collapse">
            <thead className="bg-card">
              <tr>
                {["Name", "Email", "Role", "Status", "Created"].map((h) => (
                  <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-hover-ghost-bg">
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px]"><b className="text-ink font-medium">{u.name}</b></td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{u.email}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{u.role ?? "member"}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{u.status}</td>
                  <td className="px-16 py-[10px] border-b border-hover-card text-[12.5px] text-ink2">{new Date(u.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}