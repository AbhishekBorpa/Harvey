"use client";

import * as React from "react";

const groups = [
  { name: "M&A group", members: 12, source: "local", matters: "Delta Supply, Statements (A&W)" },
  { name: "Litigation", members: 8, source: "local", matters: "Supply Agreements" },
  { name: "Real Estate", members: 6, source: "scim", matters: "—" },
  { name: "Employment", members: 4, source: "local", matters: "—" },
];

export default function AdminGroupsPage() {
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
          <button className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M8 3.4v9.2M3.4 8h9.2" />
            </svg>
            New group
          </button>
        </div>
      </div>

      <div className="tablewrap border border-line rounded-10 overflow-hidden mt-34">
        <div className="thead grid grid-cols-[26px_2fr_1fr_1fr_1.5fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
          <span></span>
          <span>Group</span>
          <span>Members</span>
          <span>Source</span>
          <span>Matters</span>
          <span></span>
        </div>
        {groups.map((g) => (
          <div key={g.name} className="drow grid grid-cols-[26px_2fr_1fr_1fr_1.5fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 cursor-pointer hover:bg-[#FCFCFB]">
            <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
            <span className="dname flex items-center gap-9 text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">{g.name}</span>
            <span className="mm text-meta text-[12px]">{g.members}</span>
            <span className="src text-meta text-[12px]">{g.source}</span>
            <span className="mt text-meta text-[12px] whitespace-nowrap overflow-hidden text-overflow-ellipsis">{g.matters}</span>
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
    </main>
  );
}
