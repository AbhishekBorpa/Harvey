"use client";

import * as React from "react";
import Link from "next/link";

const workflows = [
  { title: "Summarize discovery responses and obj…", desc: "Upload discovery responses, and Harvey will generate a summary table.", steps: "Review · 5 steps", area: "Litigation", avatar: "WL" },
  { title: "Extract metadata and contents of emails", desc: "Generate a table of key details, including date, sender, recipient, subject line, and chronology of…", steps: "Review · 3 steps", area: "Transactional", avatar: "WL" },
  { title: "Draft memo from legal research", desc: "Provide a legal research question and upload any sources, and Harvey will draft a detailed memoranda…", steps: "Draft · 2 steps", area: "Litigation", avatar: "WL" },
  { title: "Draft an interim memo from contextual in…", desc: "Upload a contextual inquiry, and Harvey will draft a memo covering the agreement's interim oper…", steps: "Draft · 2 steps", area: "Transactional", avatar: "WL" },
  { title: "Analyze a court transcript for key topics", desc: "Upload a court transcript and Harvey will produce a summary of the key topics discussed in each w…", steps: "Output · 5 steps", area: "Litigation", avatar: "WL" },
  { title: "Analyze a deposition transcript for key to…", desc: "Upload a deposition transcript and Harvey will produce a summary of the key topics discussed in…", steps: "Output · 5 steps", area: "Litigation", avatar: "WL" },
  { title: "Transcribe audio to text", desc: "Upload an audio file, and Harvey will generate a text transcription.", steps: "Output · 5 steps", area: "Financial services", avatar: "WL" },
  { title: "Summarize interview calls", desc: "Upload a call audio file, and Harvey will summarize key points.", steps: "Output · 5 steps", area: "Financial services", avatar: "WL" },
  { title: "Check a diligence request list", desc: "Upload a data room document and a diligence request list, and Harvey will determine whether t…", steps: "Review", area: "Transactional", avatar: "WL" },
  { title: "Generate a post-closing timeline", desc: "Upload an agreement and Harvey will generate a timeline of post-closing obligations.", steps: "Review · 3 steps", area: "Financial services", avatar: "WL" },
  { title: "Generate diligence insights", desc: "Provide due diligence documents and a topic, and Harvey will synthesize diligence insights across…", steps: "Output · 3 steps", area: "Financial services", avatar: "WL" },
  { title: "Extract terms from credit agreements", desc: "Upload credit agreements, and Harvey will generate a table containing key terms from each…", steps: "Review · 4 steps", area: "Financial services", avatar: "WL" },
  { title: "Extract terms from stock purchase agreem…", desc: "Upload stock purchase agreements, and Harvey will generate a table containing key terms from e…", steps: "Review · 2 steps", area: "Financial services", avatar: "WL" },
  { title: "Extract terms from supply agreements", desc: "Upload supply agreements, and Harvey will generate a table containing key terms from each…", steps: "Review · 2 steps", area: "Financial services", avatar: "WL" },
];

const areas = ["Litigation", "Transactional", "Financial services", "All practice areas"];

export default function WorkflowsPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Workflows
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Use specialized workflows to tackle complex matters
          </p>
        </div>
        <Link href="/workflows/new">
          <button className="create ml-auto flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M8 3.4v9.2M3.4 8h9.2" />
            </svg>
            Create workflow
          </button>
        </Link>
      </div>

      <div className="filters flex items-center gap-8 mt-11">
        {[ "Output", "Practice area" ].map((label) => (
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
          <input type="text" placeholder="Search" aria-label="Search workflows" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
        </label>
      </div>

      {areas.map((area) => (
        <section key={area} className="wf-section">
          <h2 className="sec mt-[13px] text-[13px] font-medium tracking-[-0.006em] text-ink">{area}</h2>
          <div className="wf-grid grid grid-cols-4 gap-16 mt-4">
            {workflows.filter((w) => area === "All practice areas" || w.area === area).map((w) => (
              <Link key={w.title} href="/workflows/1" className="block">
                <article className="wf-card bg-card rounded-8 p-[19px_17px_15px] h-[127px] flex flex-col text-left cursor-pointer hover:bg-hover-card transition-colors duration-120">
                  <h3 className="m-0 text-[13px] font-semibold tracking-[-0.012em] leading-[1.25] text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">{w.title}</h3>
                  <p className="mt-8 text-[11.4px] leading-[15.5px] tracking-[-0.004em] text-meta line-clamp-2 overflow-hidden">{w.desc}</p>
                  <div className="wf-foot mt-auto flex items-center justify-between">
                    <span className="wf-meta flex items-center gap-6 text-[11px] tracking-[-0.004em] text-meta">
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="2.6" width="12" height="10.8" rx="1.6" />
                        <path d="M2 6.4h12M6.4 6.4v7" />
                      </svg>
                      {w.steps}
                    </span>
                    <span className="wf-avatar w-[18px] h-[18px] rounded-5 bg-[#2C3538] text-[#EDEFEE] text-[7.5px] font-semibold tracking-[0.02em] flex items-center justify-center">{w.avatar}</span>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <style jsx>{`
        .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      `}</style>
    </main>
  );
}
