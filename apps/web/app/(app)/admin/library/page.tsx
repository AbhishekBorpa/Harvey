"use client";

import * as React from "react";

export default function AdminLibraryPage() {
  const guidance = [
    ["Use the firm's defined terms", "Repeat defined terms exactly; never invent shorthand", true],
    ["No headings in client emails", "Continuous prose, short subject line", true],
    ["Cite the page for every factual statement", "No whole-document citations", true],
    ["Prefer primary sources", "Statute or judgment over a summary", true],
    ["Mark drafts DRAFT — NOT FOR CIRCULATION", "Until a partner approves", true],
    ["Keep paragraphs under 120 words", "Applies to memos and alerts", false],
  ];
  const submissions = [
    ["“Clause extractor” — workflow", "Submitted by Michael Turner · M&A · requested firm-wide publishing"],
    ["“Deposition prep” — agent", "Submitted by Priya Nair · Litigation · needs eval pass before publishing"],
  ];

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Library &amp; guidance</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">What the firm publishes, and the rules Harvey follows without being asked.</p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <button className="flex items-center gap-6 h-[30px] px-12 border border-line rounded-6 font-sans text-[12.5px] font-medium text-ink bg-white hover:bg-card">Change history</button>
          <button className="flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium hover:bg-hover-dark">Add guidance</button>
        </div>
      </div>

      <div className="flex gap-20 mt-22 items-start">
        <div className="flex-1 min-w-0">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Guidance rules <span className="text-[11px] text-faint font-normal ml-2">6 live · 2 pending</span></h2>
            <div className="p-0">
              {guidance.map(([t, d, on]) => (
                <div key={String(t)} className="flex items-center gap-12 px-16 py-[13px] border-b border-[#F4F3F1] last:border-b-0">
                  <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{t}</b><p className="m-[3px_0_0] text-[11.5px] text-meta">{d}</p></div>
                  <span className={`w-[34px] h-[20px] rounded-full relative cursor-pointer flex-0-0-34 ${on ? "bg-green" : "bg-[#DDDBD7]"}`}>
                    <span className={`absolute top-[2px] w-[16px] h-[16px] rounded-full bg-white shadow ${on ? "left-[16px]" : "left-[2px]"}`} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Submissions awaiting review <span className="text-[11px] text-faint font-normal ml-2">2</span></h2>
            <div className="p-0">
              {submissions.map(([t, d]) => (
                <div key={t} className="flex items-center gap-12 px-16 py-[13px] border-b border-[#F4F3F1] last:border-b-0">
                  <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{t}</b><p className="m-[3px_0_0] text-[11.5px] text-meta">{d}</p></div>
                  <div className="flex gap-6">
                    <button className="h-[26px] px-[9px] rounded-6 text-[11.5px] font-medium bg-ink text-white hover:bg-hover-dark">Publish</button>
                    <button className="h-[26px] px-[9px] rounded-6 text-[11.5px] font-medium border border-line text-ink2 bg-white hover:bg-card">Return</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="w-[316px] flex-0-0-316">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Published library</h2>
            <div className="p-[15px_16px]">
              {[["Prompts", "24"], ["Playbooks", "11"], ["Templates", "7"], ["Workflows", "9"], ["Agents", "6"]].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-[#F3F2F0] first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
              ))}
            </div>
          </div>
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Publishing rule</h2>
            <div className="p-[15px_16px]"><p className="m-0 text-[11.5px] text-meta leading-[1.5]">Members can share inside their group. Firm-wide publishing needs a Group Lead, and an agent must pass its eval set first.</p></div>
          </div>
        </div>
      </div>
    </main>
  );
}