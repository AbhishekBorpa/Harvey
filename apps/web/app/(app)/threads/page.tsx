"use client";

import * as React from "react";
import Link from "next/link";

const threads = [
  { id: "thread-1", title: "Termination provisions in the Delta Supply agreement", matter: "Delta Supply", snippet: "Summarise the termination provisions in the Delta Supply agreement and flag anything unusual.", messages: "12 messages", time: "09:41", group: "Today", icon: "chat" },
  { id: "thread-2", title: "Draft a client alert on the Acme Corp complaint", matter: "Statements (A&W)", snippet: "Now draft an email to my client that summarises the key allegations of the complaint…", messages: "4 messages", time: "08:12", group: "Today", icon: "doc" },
  { id: "thread-3", title: "Compare the two supply agreements", matter: "Supply Agreements", snippet: "What changes between the Greenfield and Casablanca supply agreements on liability caps?", messages: "9 messages", time: "17:26", group: "Yesterday", icon: "chat" },
  { id: "thread-4", title: "Review table for the data room", matter: "Delta Supply", snippet: "Extract the change-of-control and assignment clauses from every document in the folder.", messages: "3 messages", time: "14:03", group: "Yesterday", icon: "table" },
  { id: "thread-5", title: "Patent claim chart questions", matter: "Statements (A&W)", snippet: "Which claim elements are missing from the accused product description in exhibit C?", messages: "21 messages", time: "10:47", group: "Yesterday", icon: "chat" },
  { id: "thread-6", title: "Diligence summary for Delta Supply", matter: "Delta Supply", snippet: "Draft a first-pass diligence summary organised by workstream.", messages: "18 messages", time: "Mon", group: "Last 7 days", icon: "doc" },
  { id: "thread-7", title: "Governing law across the portfolio", matter: "Supply Agreements", snippet: "List the governing law and dispute resolution forum for each agreement.", messages: "6 messages", time: "Sun", group: "Last 7 days", icon: "chat" },
  { id: "thread-8", title: "Client update on filing deadlines", matter: "Statements (A&W)", snippet: "Summarise the upcoming filing deadlines for the open matters.", messages: "2 messages", time: "Sat", group: "Last 7 days", icon: "chat" },
];

const icons: Record<string, React.ReactNode> = {
  chat: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M13.6 9.4a1.8 1.8 0 0 1-1.8 1.8H5L2.6 13.4V4.4a1.8 1.8 0 0 1 1.8-1.8h7.4a1.8 1.8 0 0 1 1.8 1.8z" /></svg>,
  doc: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><rect x="2" y="2.6" width="12" height="10.8" rx="1.6" /><path d="M2 6.4h12M6.4 6.4v7" /></svg>,
  table: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" /><path d="M9.2 2.4v3.6h3.6" /></svg>,
};

const groups = threads.reduce(
  (acc, t) => {
    if (!acc[t.group]) acc[t.group] = [];
    acc[t.group].push(t);
    return acc;
  },
  {} as Record<string, typeof threads>,
);

export default function ThreadsPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_44px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            History
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Every conversation with Harvey, searchable and filterable
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[280px] max-w-full">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="7.1" cy="7.1" r="4.4" />
              <path d="M10.4 10.4 13.2 13.2" />
            </svg>
            <input type="text" placeholder="Search conversations" aria-label="Search conversations" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
          </label>
        </div>
      </div>

      <div className="filters flex items-center gap-8 mt-11">
        {[ "All matters", "Last 30 days", "Owner" ].map((label) => (
          <button key={label} className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 font-sans text-[12.5px] text-ink bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border">
            {label}
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 6.4 8 3.4l3 3M11 9.6 8 12.6l-3-3" />
            </svg>
          </button>
        ))}
        <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[337px] max-w-full ml-auto">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <circle cx="7.1" cy="7.1" r="4.4" />
            <path d="M10.4 10.4 13.2 13.2" />
          </svg>
          <input type="text" placeholder="Search" aria-label="Search threads" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
        </label>
      </div>

      {Object.entries(groups).map(([groupName, groupThreads]) => (
        <section key={groupName} className="grp mt-32">
          <div className="ghead flex items-baseline gap-9 mb-10">
            <h2 className="m-0 text-[12.5px] font-semibold tracking-[-0.006em]">{groupName}</h2>
            <span className="text-[11.5px] text-faint">{groupThreads.length}</span>
          </div>
          <div className="hlist border border-line rounded-10 overflow-hidden">
            {groupThreads.map((t) => (
              <Link key={t.id} href={`/threads/${t.id}`} className="block">
                <div className="hrow grid grid-cols-[26px_minmax(0,1fr)_92px_58px_26px] align-items-center gap-14 p-[12px_14px] border-b border-[#F4F3F1] cursor-pointer hover:bg-hover-card">
                  <span className="hic w-[26px] h-[26px] rounded-7 bg-fill flex items-center justify-center text-ink2">{icons[t.icon]}</span>
                  <div className="hbody min-w-0">
                    <div className="htop flex items-center gap-9">
                      <span className="htitle text-[13px] font-medium text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">{t.title}</span>
                      <span className="hmatter shrink-0 text-[10.5px] text-meta bg-fill rounded-4 p-[1px_6px]">{t.matter}</span>
                    </div>
                    <p className="hsnip mt-3 text-[12px] text-meta whitespace-nowrap overflow-hidden text-overflow-ellipsis">{t.snippet}</p>
                  </div>
                  <span className="hmeta text-[11.5px] text-faint whitespace-nowrap">{t.messages}</span>
                  <span className="hwhen text-[11.5px] text-faint whitespace-nowrap text-right">{t.time}</span>
                  <button className="dots w-[24px] h-[24px] rounded-6 flex items-center justify-center text-faint hover:bg-fill hover:text-ink2" aria-label="More">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <circle cx="5.5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18.5" cy="12" r="1.6" />
                    </svg>
                  </button>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
