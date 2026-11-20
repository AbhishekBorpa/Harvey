"use client";

import * as React from "react";

const users = [
  { name: "Michael Turner", email: "mturner@firm.com", role: "Partner", status: "active", groups: "M&A group", avatar: "MT" },
  { name: "Abhishek Kuntal", email: "akuntal@firm.com", role: "Associate", status: "active", groups: "M&A group", avatar: "AK" },
  { name: "Rachel Stone", email: "rstone@firm.com", role: "Associate", status: "active", groups: "Litigation", avatar: "RS" },
  { name: "James Liu", email: "jliu@firm.com", role: "Associate", status: "invited", groups: "—", avatar: "JL" },
];

export default function AdminUsersPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Users
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Manage workspace members and their access
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[260px] max-w-full">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="7.1" cy="7.1" r="4.4" />
              <path d="M10.4 10.4 13.2 13.2" />
            </svg>
            <input type="text" placeholder="Search users" aria-label="Search users" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
          </label>
          <button className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M8 3.4v9.2M3.4 8h9.2" />
            </svg>
            Invite
          </button>
        </div>
      </div>

      <div className="tablewrap border border-line rounded-10 overflow-hidden mt-34">
        <div className="thead grid grid-cols-[26px_2fr_1.2fr_1fr_1.5fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
          <span></span>
          <span>Name</span>
          <span>Email</span>
          <span>Role</span>
          <span>Groups</span>
          <span></span>
        </div>
        {users.map((u) => (
          <div key={u.email} className="drow grid grid-cols-[26px_2fr_1.2fr_1fr_1.5fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 cursor-pointer hover:bg-[#FCFCFB]">
            <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
            <span className="dname flex items-center gap-9 text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">
              <span className="av w-[20px] h-[20px] shrink-0 rounded-full bg-[#EFEDEA] text-[#6E6C68] text-[8.5px] font-semibold flex items-center justify-center border-[1.5px] border-white ml-0">{u.avatar}</span>
              {u.name}
            </span>
            <span className="em text-meta text-[12px] whitespace-nowrap overflow-hidden text-overflow-ellipsis">{u.email}</span>
            <span className="rl text-meta text-[12px]">{u.role}</span>
            <span className="gr text-meta text-[12px]">{u.groups}</span>
            <span className={`st ${u.status === "active" ? "text-[#4E7D68]" : "text-[#A5762A]"}`}>{u.status === "active" ? "Active" : "Invited"}</span>
          </div>
        ))}
      </div>
    </main>
  );
}
