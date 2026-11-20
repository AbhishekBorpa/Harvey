"use client";

import * as React from "react";
import Link from "next/link";

const items = [
  { kind: "Prompt", title: "Termination clause review", desc: "Review a draft agreement for termination rights, notice periods and cure provisions, and flag anything off-market.", tags: ["Litigation", "Contracts"], avatar: "MT", uses: "214 uses", updated: "2 days ago" },
  { kind: "Prompt", title: "Client alert in house style", desc: "Turn a judgment, filing or press release into a client alert following the firm's structure and tone.", tags: ["Marketing"], avatar: "AK", uses: "168 uses", updated: "5 days ago" },
  { kind: "Prompt", title: "Diligence summary by workstream", desc: "Read a data room folder and produce a first-pass diligence summary grouped by workstream.", tags: ["M&A"], avatar: "MT", uses: "96 uses", updated: "1 week ago" },
  { kind: "Playbook", title: "Deposition prep pack", desc: "Build a witness preparation pack from transcripts, pleadings and prior testimony.", tags: ["Litigation"], avatar: "RS", uses: "74 uses", updated: "2 weeks ago" },
  { kind: "Playbook", title: "Firm contract playbook", desc: "The firm's standard positions on liability caps, indemnities, termination and governing law.", tags: ["Contracts", "M&A"], avatar: "MT", uses: "132 uses", updated: "3 weeks ago" },
  { kind: "Template", title: "Board minutes template", desc: "Standard board minutes with resolutions and attendance in the firm's format.", tags: ["Corporate"], avatar: "AK", uses: "41 uses", updated: "1 month ago" },
];

const iconMap: Record<string, React.ReactNode> = {
  Prompt: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M9.9 2.7 13.3 6.1 6.2 13.2l-3.5.7.7-3.5z" /></svg>,
  Playbook: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><path d="M8 3.4C6.9 2.4 5.4 2 3.8 2H2.6v9.6h1.6c1.4 0 2.8.4 3.8 1.4 1-1 2.4-1.4 3.8-1.4h1.6V2h-1.2c-1.6 0-3.1.4-4.2 1.4z" /><path d="M8 3.4v9.6" /></svg>,
  Template: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.8" /><path d="M2.6 6.4h10.8M6.4 2.6v10.8" /></svg>,
};

export default function LibraryPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_44px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Library
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Saved prompts, playbooks and templates your firm reuses
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[250px] max-w-full">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="7.1" cy="7.1" r="4.4" />
              <path d="M10.4 10.4 13.2 13.2" />
            </svg>
            <input type="text" placeholder="Search library" aria-label="Search library" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
          </label>
          <Link href="/library/new">
            <button className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
              New
            </button>
          </Link>
        </div>
      </div>

      <div className="tabs flex items-center gap-2 mt-22 border-b border-line">
        {[
          ["All", "42"],
          ["Prompts", "24"],
          ["Playbooks", "11"],
          ["Templates", "7"],
        ].map((t) => (
          <Link key={t[0]} href="/library" className={`tab h-[34px] px-12 text-[12.5px] border-b-[1.5px] border-transparent mb-[-1px] hover:text-ink ${t[0] === "All" ? "text-ink font-medium border-b-ink" : "text-meta"}`}>
            {t[0]}
            <span className="n text-[11px] text-faint ml-5">{t[1]}</span>
          </Link>
        ))}
      </div>

      <div className="filters flex items-center gap-8 mt-14">
        {[
          "All practice areas",
          "Most used",
          "Mine only",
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

      <div className="grid grid-cols-3 gap-16 mt-18">
        {items.map((item) => (
          <article key={item.title} className="lcard border border-line rounded-10 p-[15px_16px_13px] bg-white cursor-pointer hover:bg-card hover:border-[#E2E1DE] transition-colors duration-120">
            <div className="ltop flex items-center gap-8">
              <span className="lic w-[26px] h-[26px] rounded-7 bg-fill flex items-center justify-center text-ink2">{iconMap[item.kind]}</span>
              <span className="kind text-[10.5px] font-medium text-meta bg-fill rounded-4 p-[1px_6px]">{item.kind}</span>
              <button className="dots ml-auto w-[24px] h-[24px] rounded-6 flex items-center justify-center text-faint hover:bg-fill hover:text-ink2" aria-label="More">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <circle cx="5.5" cy="12" r="1.6" />
                  <circle cx="12" cy="12" r="1.6" />
                  <circle cx="18.5" cy="12" r="1.6" />
                </svg>
              </button>
            </div>
            <h3 className="mt-11 m-0 text-[13px] font-semibold tracking-[-0.012em]">{item.title}</h3>
            <p className="mt-5 text-[12px] leading-[1.5] text-meta line-clamp-2 overflow-hidden">{item.desc}</p>
            <div className="tags flex flex-wrap gap-5 mt-10">
              {item.tags.map((tag) => (
                <span key={tag} className="tg text-[10.5px] text-meta border border-line rounded-4 p-[1px_6px]">{tag}</span>
              ))}
            </div>
            <div className="lfoot mt-auto pt-12 flex items-center gap-8 text-[11.5px] text-faint">
              <span className="av w-[19px] h-[19px] rounded-full bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center">{item.avatar}</span>
              <span>{item.uses}</span>
              <span className="upd ml-auto">{item.updated}</span>
            </div>
          </article>
        ))}
      </div>

      <style jsx>{`
        .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      `}</style>
    </main>
  );
}
