"use client";

import * as React from "react";

const connectors = [
  { name: "iManage", type: "API + MCP", status: "connected" as const, lastSynced: "2h ago" },
  { name: "SharePoint", type: "API", status: "connected" as const, lastSynced: "45m ago" },
  { name: "NetDocuments", type: "API", status: "disconnected" as const, lastSynced: "—" },
  { name: "Google Drive", type: "API", status: "connected" as const, lastSynced: "3d ago" },
];

export default function AdminConnectorsPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Connectors
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Enable document sources for your workspace
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[260px] max-w-full">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="7.1" cy="7.1" r="4.4" />
              <path d="M10.4 10.4 13.2 13.2" />
            </svg>
            <input type="text" placeholder="Search connectors" aria-label="Search connectors" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
          </label>
        </div>
      </div>

      <div className="tablewrap border border-line rounded-10 overflow-hidden mt-34">
        <div className="thead grid grid-cols-[26px_2fr_1.5fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
          <span></span>
          <span>Connector</span>
          <span>Type</span>
          <span>Status</span>
          <span>Last synced</span>
          <span></span>
        </div>
        {connectors.map((c) => (
          <div key={c.name} className="drow grid grid-cols-[26px_2fr_1.5fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 cursor-pointer hover:bg-[#FCFCFB]">
            <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
            <span className="dname flex items-center gap-9 text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">{c.name}</span>
            <span className="ty text-meta text-[12px]">{c.type}</span>
            <span className={`st ${c.status === "connected" ? "text-[#4E7D68]" : "text-[#B23B3B]"}`}>{c.status === "connected" ? "Connected" : "Disconnected"}</span>
            <span className="ls text-meta text-[12px]">{c.lastSynced}</span>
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
