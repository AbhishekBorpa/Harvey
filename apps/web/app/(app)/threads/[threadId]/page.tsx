"use client";

import * as React from "react";

const citations = [
  { id: 1, doc: "Delta_Supply_Agreement_2024.pdf", pages: "pp. 14–16" },
  { id: 2, doc: "Amendment_No2_Delta_Supply.pdf", pages: "p. 3" },
  { id: 3, doc: "Delta_Supply_Side_Letter.pdf", pages: "p. 1" },
];

export default function ChatPage() {
  const [input, setInput] = React.useState("");

  return (
    <main className="main flex-1 min-w-0 flex flex-col h-screen">
      <div className="chathead flex-shrink-0 h-[52px] flex items-center gap-10 px-[24px]_0_[26px] border-b border-line">
        <span className="ttl text-[13.5px] font-medium tracking-[-0.006em] whitespace-nowrap overflow-hidden text-overflow-ellipsis">
          Termination provisions <span className="text-meta font-normal">· Delta Supply</span>
        </span>
        <div className="right ml-auto flex items-center gap-8">
          <button className="ibtn w-[28px] h-[28px] rounded-7 flex items-center justify-center text-ink2 hover:bg-fill" aria-label="Share">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12.2" cy="3.4" r="1.9" /><circle cx="3.8" cy="8" r="1.9" /><circle cx="12.2" cy="12.6" r="1.9" /><path d="M5.5 7.1 10.5 4.3M5.5 8.9l5 2.8" />
            </svg>
          </button>
          <button className="ibtn w-[28px] h-[28px] rounded-7 flex items-center justify-center text-ink2 hover:bg-fill" aria-label="More">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18.5" cy="12" r="1.6" /></svg>
          </button>
        </div>
      </div>

      <div className="scroll flex-1 min-h-0 overflow-y-auto p-[26px]_0_[8px]">
        <div className="thread max-w-[780px] mx-auto p-0_[26px]">
          <div className="msg-user flex justify-end mb-26">
            <div className="bubble max-w-[78%] bg-fill rounded-[14px_14px_4px_14px] p-[11px_15px] text-[14px] leading-[1.5] tracking-[-0.004em] text-ink">
              <div className="ctx flex items-center gap-6 mb-7 text-[11.5px] text-meta">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round"><path d="M1.9 4.9a1.5 1.5 0 0 1 1.5-1.5h2.4l1.5 1.7h4.9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5H3.4a1.5 1.5 0 0 1-1.5-1.5z" /></svg>
                Delta Supply · 3 documents
              </div>
              Summarise the termination provisions in the Delta Supply agreement and flag anything that looks unusual.
            </div>
          </div>

          <div className="msg-ai flex gap-12 mb-8">
            <div className="avatar w-[24px] h-[24px] shrink-0 rounded-7 bg-ink flex items-center justify-center mt-1">
              <svg width="13" height="13" viewBox="0 0 16 16" stroke="#fff" strokeWidth="1.25" strokeLinecap="round"><path d="M8 4.5v7M4.5 8h7M5.6 5.6l4.8 4.8M10.4 5.6 5.6 10.4" /></svg>
            </div>
            <div className="answer flex-1 min-w-0 text-[14px] leading-[1.62] tracking-[-0.004em] text-[#22201D]">
              <p className="m-0 mb-12">
                The Delta Supply agreement can be terminated in three ways, and one of them is drafted unusually broadly. Termination for convenience needs <strong className="font-semibold text-ink">90 days’ written notice</strong>, while breach-based termination runs on a 30-day cure period.{" "}
                <span className="cite min-w-[15px] h-[15px] px-3 py-[-1px] rounded-4 bg-chip-plain-bg text-meta text-[9.5px] font-semibold cursor-pointer vertical-[1px] hover:bg-hover-card hover:text-ink">
                  1
                </span>
              </p>

              <h4 className="mt-18 mb-8 text-[13px] font-semibold tracking-[-0.006em] text-ink">Key terms</h4>
              <table className="tbl w-full border-collapse border-spacing-0 mt-6 mb-16 border border-line rounded-10 overflow-hidden">
                <thead>
                  <tr>
                    <th className="bg-card text-[11.5px] font-medium text-meta text-left p-[8px_12px] border-b border-line">Provision</th>
                    <th className="bg-card text-[11.5px] font-medium text-meta text-left p-[8px_12px] border-b border-line">Position in the agreement</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-[9px_12px] text-[12.5px] text-[#22201D] border-b border-[#F3F2F0] vertical-align-top">Term &amp; renewal</td>
                    <td className="p-[9px_12px] text-[12.5px] text-[#22201D] border-b border-[#F3F2F0] vertical-align-top">3-year initial term, auto-renews annually unless notice is given 60 days before expiry{" "}
                      <span className="cite min-w-[15px] h-[15px] px-3 py-[-1px] rounded-4 bg-chip-plain-bg text-meta text-[9.5px] font-semibold cursor-pointer vertical-[1px] hover:bg-hover-card hover:text-ink ml-3">1</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-[9px_12px] text-[12.5px] text-[#22201D] border-b border-[#F3F2F0] vertical-align-top">Termination for convenience</td>
                    <td className="p-[9px_12px] text-[12.5px] text-[#22201D] border-b border-[#F3F2F0] vertical-align-top">Either party, 90 days’ written notice{" "}
                      <span className="cite min-w-[15px] h-[15px] px-3 py-[-1px] rounded-4 bg-chip-plain-bg text-meta text-[9.5px] font-semibold cursor-pointer vertical-[1px] hover:bg-hover-card hover:text-ink ml-3">1</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-[9px_12px] text-[12.5px] text-[#22201D] border-b border-[#F3F2F0] vertical-align-top">Termination for breach</td>
                    <td className="p-[9px_12px] text-[12.5px] text-[#22201D] border-b border-[#F3F2F0] vertical-align-top">30-day cure period after written notice of material breach{" "}
                      <span className="cite min-w-[15px] h-[15px] px-3 py-[-1px] rounded-4 bg-chip-plain-bg text-meta text-[9.5px] font-semibold cursor-pointer vertical-[1px] hover:bg-hover-card hover:text-ink ml-3">2</span>
                    </td>
                  </tr>
                </tbody>
              </table>

              <h4 className="mt-18 mb-8 text-[13px] font-semibold tracking-[-0.006em] text-ink">What looks unusual</h4>
              <ul className="m-0 p-0 list-none mb-14">
                <li className="relative pl-16 mb-8">
                  Clause 12.4 lets Delta Supply terminate for convenience on <strong className="font-semibold text-ink">30 days</strong> notice while the customer needs 90 — the notice periods are asymmetric.{" "}
                  <span className="cite min-w-[15px] h-[15px] px-3 py-[-1px] rounded-4 bg-chip-plain-bg text-meta text-[9.5px] font-semibold cursor-pointer vertical-[1px] hover:bg-hover-card hover:text-ink ml-3">1</span>
                </li>
                <li className="relative pl-16 mb-8">
                  The cure period in 12.2 applies only to payment breaches; other material breaches can be terminated immediately.{" "}
                  <span className="cite min-w-[15px] h-[15px] px-3 py-[-1px] rounded-4 bg-chip-plain-bg text-meta text-[9.5px] font-semibold cursor-pointer vertical-[1px] hover:bg-hover-card hover:text-ink ml-3">2</span>
                </li>
                <li className="relative pl-16 mb-8">
                  Amendment No. 2 deletes the termination-for-convenience right for the customer but leaves it in place for Delta Supply.{" "}
                  <span className="cite min-w-[15px] h-[15px] px-3 py-[-1px] rounded-4 bg-chip-plain-bg text-meta text-[9.5px] font-semibold cursor-pointer vertical-[1px] hover:bg-hover-card hover:text-ink ml-3">3</span>
                </li>
              </ul>

              <div className="sources mt-18 pt-14 border-t border-line">
                <div className="lbl text-[11px] font-semibold tracking-[0.04em] uppercase text-faint mb-9">Sources</div>
                {citations.map((c) => (
                  <div key={c.id} className="src flex items-center gap-9 p-[7px_9px] ml-[-9px] rounded-8 text-[12.5px] text-ink2 hover:bg-card cursor-pointer">
                    <span className="pdf w-[20px] h-[20px] shrink-0 rounded-5 bg-chip-pdf flex items-center justify-center">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="#B0303F"><path d="M12.1 2.8 18.9 21h-4.2l-1.3-3.9h-4.1L8 21H3.8L10.3 2.8zm-.1 5.6-1.3 4.6h2.6z" /></svg>
                    </span>
                    {c.doc}
                    <span className="pg ml-auto text-[11.5px] text-faint">{c.pages}</span>
                  </div>
                ))}
              </div>

              <div className="actions flex items-center gap-2 mt-12 text-faint">
                <button className="w-[26px] h-[26px] rounded-6 flex items-center justify-center text-meta hover:bg-fill hover:text-ink" aria-label="Copy">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><rect x="5.6" y="5.6" width="8" height="8" rx="1.6" /><path d="M10.4 3.4H4a1.6 1.6 0 0 0-1.6 1.6v6.4" /></svg>
                </button>
                <button className="w-[26px] h-[26px] rounded-6 flex items-center justify-center text-meta hover:bg-fill hover:text-ink" aria-label="Good">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><path d="M5.4 13.6V6.8l3.1-5.2c.9.1 1.4.7 1.4 1.6v2.6h2.6a1.4 1.4 0 0 1 1.4 1.7l-.9 4.6a1.4 1.4 0 0 1-1.4 1.1z" /><path d="M5.4 6.8H2.6v6.8h2.8" /></svg>
                </button>
                <button className="w-[26px] h-[26px] rounded-6 flex items-center justify-center text-meta hover:bg-fill hover:text-ink" aria-label="Bad">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><path d="M5.4 2.4v6.8L8.5 14.4c.9-.1 1.4-.7 1.4-1.6V10.2h2.6a1.4 1.4 0 0 0 1.4-1.7l-.9-4.6a1.4 1.4 0 0 0-1.4-1.1z" /><path d="M5.4 9.2H2.6V2.4h2.8" /></svg>
                </button>
                <span className="sep w-[1px] h-[14px] bg-line mx-6" />
                <button className="w-[26px] h-[26px] rounded-6 flex items-center justify-center text-meta hover:bg-fill hover:text-ink" aria-label="Regenerate">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M13.2 8a5.2 5.2 0 1 1-1.6-3.8" /><path d="M13.4 2.2v3.2h-3.2" /></svg>
                </button>
              </div>

              <div className="followups flex flex-wrap gap-8 mt-22 mb-4 ml-[36px]">
                <button className="flex items-center gap-7 h-[32px] px-12 border border-line rounded-8 bg-white text-[12.5px] text-ink2 hover:bg-hover-ghost-bg hover:border-hover-ghost-border">Draft a termination notice</button>
                <button className="flex items-center gap-7 h-[32px] px-12 border border-line rounded-8 bg-white text-[12.5px] text-ink2 hover:bg-hover-ghost-bg hover:border-hover-ghost-border">Compare with the Delta Supply side letter</button>
                <button className="flex items-center gap-7 h-[32px] px-12 border border-line rounded-8 bg-white text-[12.5px] text-ink2 hover:bg-hover-ghost-bg hover:border-hover-ghost-border">What notice must we give to avoid renewal?</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="composer flex-shrink-0 p-[10px]_[26px]_[18px]">
        <div className="inner max-w-[780px] mx-auto">
          <div className="prompt bg-fill rounded-12 flex flex-col p-[12px]_[12px]_[10px]">
            <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask a follow-up…" rows={1} className="w-full border-none bg-none resize-none outline-none h-[26px] font-sans text-[14px] leading-[1.45] text-ink p-[2px]_[6px]_[0]_[6px]" />
            <div className="prompt-bar flex items-center gap-6 h-[30px]">
              <button className="tb flex items-center gap-6 h-[26px] p-[0_7px] rounded-6 text-[12px] tracking-[-0.005em] text-ink2 whitespace-nowrap pl-[5px] hover:bg-[#EFEEEB]">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="M8 3.4v9.2M3.4 8h9.2" /></svg>Files and sources
              </button>
              <button className="tb opt flex items-center gap-6 h-[26px] p-[0_7px] rounded-6 text-[12px] tracking-[-0.005em] text-ink2 whitespace-nowrap hover:bg-[#EFEEEB]">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="M2.6 4.6h7.2M2.6 8h7.2M2.6 11.4h7.2" /><path d="M12.4 6.5v4.2M10.3 8.6h4.2" /></svg>Prompts
              </button>
              <span className="tb-sep opt w-[1px] h-[13px] bg-[#DFDEDA] mx-6" />
              <button className="tb opt flex items-center gap-6 h-[26px] p-[0_7px] rounded-6 text-[12px] tracking-[-0.005em] text-ink2 whitespace-nowrap hover:bg-[#EFEEEB]">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M2.4 5.4h3.1M9 5.4h4.6M2.4 10.6h4.6M9.9 10.6h3.7" /><circle cx="7.3" cy="5.4" r="1.6" /><circle cx="8.1" cy="10.6" r="1.6" /></svg>Customize
              </button>
              <button className="ask ml-auto h-[28px] px-12 rounded-7 bg-ink text-white font-sans text-[12.5px] tracking-[-0.005em] flex items-center gap-6 hover:bg-hover-dark" onClick={() => setInput("")}>
                Ask Harvey<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M8 12.6V3.4M4 7.4 8 3.4l4 4" /></svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
