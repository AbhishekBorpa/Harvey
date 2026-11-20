"use client";

import * as React from "react";
import Link from "next/link";

const yourAgents = [
  { title: "Diligence summariser", desc: "Reads every document in a data room and drafts a diligence summary organised by workstream.", runs: "128 runs · 2h ago", status: "pub" as const, avatar: "MT" },
  { title: "Clause extractor", desc: "Pulls termination, liability and governing-law clauses out of a document set into a review table.", runs: "342 runs · 40m ago", status: "pub" as const, avatar: "MT" },
  { title: "Deposition prep", desc: "Builds a witness prep pack from deposition transcripts, pleadings and prior testimony.", runs: "57 runs · Yesterday", status: "pub" as const, avatar: "AK" },
];

const shared = [
  { title: "Client alert drafter", desc: "Turns a new judgment or filing into a client alert in the firm's house style.", runs: "Not run yet", status: "draft" as const, avatar: "AK" },
  { title: "Contract deviation check", desc: "Compares incoming agreements against the firm playbook and flags departures clause by clause.", runs: "96 runs · 3d ago", status: "pub" as const, avatar: "RS" },
  { title: "Filing tracker", desc: "Watches court dockets for new filings in open matters and posts a daily digest.", runs: "1,204 runs · 5d ago", status: "pause" as const, avatar: "RS" },
];

const iconMap: Record<string, React.ReactNode> = {
  "Diligence summariser": <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" /><path d="M9.2 2.4v3.6h3.6" /></svg>,
  "Clause extractor": <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2.6" width="12" height="10.8" rx="1.6" /><path d="M2 6.4h12M6.4 6.4v7" /></svg>,
  "Deposition prep": <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3.4C6.9 2.4 5.4 2 3.8 2H2.6v9.6h1.6c1.4 0 2.8.4 3.8 1.4 1-1 2.4-1.4 3.8-1.4h1.6V2h-1.2c-1.6 0-3.1.4-4.2 1.4z" /><path d="M8 3.4v9.6" /></svg>,
  "Client alert drafter": <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M9.9 2.7 13.3 6.1 6.2 13.2l-3.5.7.7-3.5z" /></svg>,
  "Contract deviation check": <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2.2 3.2 4v3.9c0 3 2 5.4 4.8 6.1 2.8-.7 4.8-3.1 4.8-6.1V4z" /><path d="M6 8l1.5 1.5L10.2 6.8" /></svg>,
  "Filing tracker": <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="5.6" /><path d="M8 4.8V8l2.2 1.5" /></svg>,
};

const statusStyles: Record<string, { bg: string; border: string; color: string; dot: string }> = {
  pub: { bg: "bg-green-pill-bg", border: "border-green-pill-border", color: "text-green", dot: "bg-green" },
  draft: { bg: "bg-white", border: "border-[#E2E1DE]", color: "text-[#6E6C68]", dot: "bg-[#B7B5B0]" },
  pause: { bg: "bg-[#FDF6E9]", border: "border-[#F5E3C0]", color: "text-[#A5762A]", dot: "bg-[#C79A45]" },
};

export default function AgentsPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Agents</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Delegate recurring work to agents that run on your matters</p>
        </div>
        <Link href="/agents/new">
          <button className="create ml-auto flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M8 3.4v9.2M3.4 8h9.2" /></svg>
            Create agent
          </button>
        </Link>
      </div>

      <div className="filters flex items-center gap-8 mt-11">
        {["Status", "Practice area", "Owner"].map((label) => (
          <button key={label} className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 font-sans text-[12.5px] text-ink bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border">
            {label}<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 6.4 8 3.4l3 3M11 9.6 8 12.6l-3-3" /></svg>
          </button>
        ))}
        <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[337px] max-w-full ml-auto">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="7.1" cy="7.1" r="4.4" /><path d="M10.4 10.4 13.2 13.2" /></svg>
          <input type="text" placeholder="Search agents" aria-label="Search agents" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
        </label>
      </div>

      <section className="sec mt-34">
        <div className="sechead flex items-baseline gap-10 mb-14">
          <h2 className="m-0 text-[13px] font-semibold tracking-[-0.006em]">Your agents</h2><span className="count text-[12px] text-faint">{yourAgents.length}</span>
          <a href="#" className="link ml-auto text-[12.5px] text-meta flex items-center gap-5 hover:text-ink">Manage<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 8h7M8.2 4.5 11.7 8l-3.5 3.5" /></svg></a>
        </div>
        <div className="grid grid-cols-3 gap-16">
          {yourAgents.map((a) => {
            const s = statusStyles[a.status];
            return (
              <Link key={a.title} href="/agents/1" className="block">
                <article className="card bg-card rounded-10 p-[17px_17px_14px] min-h-[150px] flex flex-col text-left cursor-pointer hover:bg-hover-card transition-colors duration-120">
                  <div className="top flex gap-11">
                    <span className="tile w-[30px] h-[30px] shrink-0 rounded-8 bg-white border border-line flex items-center justify-center text-ink">{iconMap[a.title]}</span>
                    <div className="ttl min-w-0">
                      <h3 className="m-0 text-[13px] font-semibold tracking-[-0.012em] leading-[1.3]">{a.title}</h3>
                      <p className="mt-4 text-[12px] leading-[1.45] tracking-[-0.004em] text-meta line-clamp-2">{a.desc}</p>
                    </div>
                  </div>
                  <div className="foot mt-auto pt-12 flex items-center gap-10">
                    <span className={`pill inline-flex items-center gap-5 h-[20px] px-7 rounded-5 border-[1px] font-sans text-[11px] font-medium ${s.bg} ${s.border} ${s.color}`}>
                      <span className={`i w-[5px] h-[5px] rounded-full ${s.dot}`} />{a.status === "pub" ? "Published" : a.status === "draft" ? "Draft" : "Paused"}
                    </span>
                    <span className="meta text-[11.5px] text-faint">{a.runs}</span>
                    <span className="owner ml-auto w-[20px] h-[20px] rounded-full bg-avatar-bg text-avatar-text text-[9px] font-semibold flex items-center justify-center">{a.avatar}</span>
                  </div>
                </article>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="sec mt-34">
        <div className="sechead flex items-baseline gap-10 mb-14">
          <h2 className="m-0 text-[13px] font-semibold tracking-[-0.006em]">Shared with your group</h2><span className="count text-[12px] text-faint">{shared.length}</span>
          <a href="#" className="link ml-auto text-[12.5px] text-meta flex items-center gap-5 hover:text-ink">See all<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 8h7M8.2 4.5 11.7 8l-3.5 3.5" /></svg></a>
        </div>
        <div className="grid grid-cols-3 gap-16">
          {shared.map((a) => {
            const s = statusStyles[a.status];
            return (
              <Link key={a.title} href="/agents/1" className="block">
                <article className="card bg-card rounded-10 p-[17px_17px_14px] min-h-[150px] flex flex-col text-left cursor-pointer hover:bg-hover-card transition-colors duration-120">
                  <div className="top flex gap-11">
                    <span className="tile w-[30px] h-[30px] shrink-0 rounded-8 bg-white border border-line flex items-center justify-center text-ink">{iconMap[a.title]}</span>
                    <div className="ttl min-w-0">
                      <h3 className="m-0 text-[13px] font-semibold tracking-[-0.012em] leading-[1.3]">{a.title}</h3>
                      <p className="mt-4 text-[12px] leading-[1.45] tracking-[-0.004em] text-meta line-clamp-2">{a.desc}</p>
                    </div>
                  </div>
                  <div className="foot mt-auto pt-12 flex items-center gap-10">
                    <span className={`pill inline-flex items-center gap-5 h-[20px] px-7 rounded-5 border-[1px] font-sans text-[11px] font-medium ${s.bg} ${s.border} ${s.color}`}>
                      <span className={`i w-[5px] h-[5px] rounded-full ${s.dot}`} />{a.status === "pub" ? "Published" : a.status === "draft" ? "Draft" : "Paused"}
                    </span>
                    <span className="meta text-[11.5px] text-faint">{a.runs}</span>
                    <span className="owner ml-auto w-[20px] h-[20px] rounded-full bg-avatar-bg text-avatar-text text-[9px] font-semibold flex items-center justify-center">{a.avatar}</span>
                  </div>
                </article>
              </Link>
            );
          })}
        </div>
      </section>

      <style jsx>{`.line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }`}</style>
    </main>
  );
}
