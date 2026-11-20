"use client";

import * as React from "react";
import Link from "next/link";

const items = [
  { group: "Drafting style", count: "3", desc: "Applies to everyone unless scoped", rules: [
    { title: "Use the firm's defined terms", scope: "Everyone", body: "Repeat the defined term exactly as it appears in the agreement, including capitalisation. Never invent a shorthand.", avatar: "MT", updated: "2 days ago", on: true },
    { title: "No headings in client emails", scope: "Everyone", body: "Write client updates as continuous prose with a short subject line. Avoid bullet lists unless the client asks for them.", avatar: "AK", updated: "5 days ago", on: true },
    { title: "Keep paragraphs under 120 words", scope: "M&A group", body: "Long paragraphs get skipped. Split at the point where the reader needs a breath.", avatar: "RS", updated: "2 weeks ago", on: false },
  ]},
  { group: "Citation and research", count: "2", desc: "Applies to everyone unless scoped", rules: [
    { title: "Cite the page for every factual statement", scope: "Everyone", body: "Every assertion about a document must carry a citation to the page it came from. Do not cite a whole document.", avatar: "MT", updated: "1 day ago", on: true },
    { title: "Prefer primary sources", scope: "Everyone", body: "Cite the statute, rule or judgment rather than a secondary summary. If only a summary is available, say so.", avatar: "MT", updated: "3 weeks ago", on: true },
  ]},
  { group: "Client communications", count: "1", desc: "Applies to everyone unless scoped", rules: [
    { title: "Flag anything sent outside the firm", scope: "Everyone", body: "Drafts that leave the firm must be marked DRAFT — NOT FOR CIRCULATION until a partner approves.", avatar: "AK", updated: "1 week ago", on: true },
  ]},
];

export default function GuidancePage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_44px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Guidance
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta max-w-[620px]">
            Firm guidance Harvey follows when it drafts, reviews and answers — house style, citation rules and client communication preferences.
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[230px] max-w-full">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="7.1" cy="7.1" r="4.4" />
              <path d="M10.4 10.4 13.2 13.2" />
            </svg>
            <input type="text" placeholder="Search guidance" aria-label="Search guidance" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
          </label>
          <Link href="/guidance/new">
            <button className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
              Add guidance
            </button>
          </Link>
        </div>
      </div>

      <div className="filters flex items-center gap-8 mt-16">
        {[
          "Everyone",
          "All categories",
          "Enabled only",
        ].map((label, i) => (
          <button
            key={label}
            className={`fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 font-sans text-[12.5px] text-ink bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border ${i === 0 ? "bg-fill border-[#E2E1DE]" : ""}`}
          >
            {label}
            {i === 0 && (
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 6.4 8 3.4l3 3M11 9.6 8 12.6l-3-3" />
              </svg>
            )}
            {i === 2 && (
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2.6 4h10.8l-4.2 4.8v3.4l-2.4 1.2V8.8z" />
              </svg>
            )}
          </button>
        ))}
      </div>

      {items.map((g) => (
        <section key={g.group} className="grp mt-28">
          <div className="ghead flex items-baseline gap-9 mb-10">
            <h2 className="m-0 text-[12.5px] font-semibold tracking-[-0.006em]">{g.group}</h2>
            <span className="text-[11.5px] text-faint">{g.count}</span>
            <span className="desc ml-auto text-[11.5px] text-faint">{g.desc}</span>
          </div>
          <div className="list border border-line rounded-10 overflow-hidden">
            {g.rules.map((r) => (
              <div key={r.title} className="grow flex align-items-flex-start gap-14 p-[14px_16px] border-b border-[#F3F2F0] cursor-pointer hover:bg-[#FCFCFB]">
                <div className="gbody flex-1 min-w-0">
                  <div className="gtitle flex items-center gap-9">
                    <h3 className="m-0 text-[13px] font-medium text-ink">{r.title}</h3>
                    <span className="scope text-[10.5px] text-meta bg-fill rounded-4 p-[1px_6px]">{r.scope}</span>
                  </div>
                  <p className="mt-4 text-[12px] leading-[1.5] text-meta line-clamp-2 overflow-hidden">{r.body}</p>
                  <div className="gmeta mt-7 flex items-center gap-8 text-[11px] text-faint">
                    <span className="av w-[18px] h-[18px] rounded-full bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center">{r.avatar}</span>
                    <span>Updated {r.updated}</span>
                  </div>
                </div>
                <span className={`sw w-[34px] h-[20px] rounded-[20px] ${r.on ? "bg-[#3E6B52]" : "bg-[#DDDBD7]"} mt-2 shrink-0 transition-colors duration-150`} role="switch" aria-checked={r.on}>
                  <span className={`absolute w-[16px] h-[16px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,.18)] transition-transform duration-150 ${r.on ? "translate-x-[16px]" : "translate-x-0"}`} />
                </span>
              </div>
            ))}
          </div>
        </section>
      ))}

      <div className="note mt-22 flex gap-10 border border-line rounded-10 p-[13px_15px] bg-card">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" className="text-meta shrink-0 mt-1">
          <circle cx="8" cy="8" r="5.8" />
          <path d="M8 7.4v3.2M8 5.2h.01" />
        </svg>
        <p className="m-0 text-[12px] leading-[1.55] text-meta">
          <b className="font-medium text-ink2">Guidance is applied silently.</b> Harvey follows these instructions without mentioning them in answers. Changes take effect on the next conversation — nothing already drafted is rewritten.
        </p>
      </div>

      <style jsx>{`
        .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .absolute { position: absolute }
        .translate-x-0 { transform: translateX(0) }
        .translate-x-\[16px\] { transform: translateX(16px) }
      `}</style>
    </main>
  );
}
