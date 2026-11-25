"use client";

import * as React from "react";
import Link from "next/link";

type G = { id: string; name: string; source: string; member_count: number; leader_user_id: string | null; created_at: string };

export default function AdminGroupsPage() {
  const [groups, setGroups] = React.useState<G[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/groups", { credentials: "include" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || "Failed"); setGroups(d.groups ?? []); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Groups
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Manage access groups and SCIM directory sync
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[260px] max-w-full">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="7.1" cy="7.1" r="4.4" />
              <path d="M10.4 10.4 13.2 13.2" />
            </svg>
            <input type="text" placeholder="Search groups" aria-label="Search groups" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
          </label>
          <Link href="/admin/groups/new" className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark no-underline">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M8 3.4v9.2M3.4 8h9.2" />
            </svg>
            New group
          </Link>
        </div>
      </div>

      {loading && <p className="text-[13.5px] text-meta mt-24">Loading groups…</p>}
      {error && <p className="text-[13.5px] text-red mt-24">{error}</p>}
      {!loading && !error && groups.length === 0 && <p className="text-[13.5px] text-meta mt-24">No groups yet.</p>}
      {!loading && !error && groups.length > 0 && (
        <div className="tablewrap border border-line rounded-10 overflow-hidden mt-34">
          <div className="thead grid grid-cols-[26px_2fr_1fr_1.5fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
            <span></span>
            <span>Group</span>
            <span>Members</span>
            <span>Source</span>
            <span></span>
          </div>
          {groups.map((g) => (
            <div key={g.id} className="drow grid grid-cols-[26px_2fr_1fr_1.5fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">
              <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
              <span className="dname flex items-center gap-9 text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">{g.name}{g.leader_user_id ? " — Lead" : ""}</span>
              <span className="mm text-meta text-[12px]">{g.member_count}</span>
              <span className="src text-meta text-[12px]">{g.source}</span>
              <button className="dots w-[24px] h-[24px] rounded-6 flex items-center justify-center text-faint hover:bg-fill hover:text-ink2" aria-label="More">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <circle cx="5.5" cy="12" r="1.6" />
                  <circle cx="12" cy="12" r="1.6" />
                  <circle cx="18.5" cy="12" r="1.6" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
