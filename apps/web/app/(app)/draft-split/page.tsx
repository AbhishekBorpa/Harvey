"use client";

import * as React from "react";
import { Button } from "@harvey/ui";
import { Pill } from "@harvey/ui";

export default function DraftSplitViewPage() {
  return (
    <main className="main flex-1 min-w-0 flex h-screen overflow-hidden">
      <div className="chat-side w-[calc(50%-12px)] border-r border-line flex flex-col">
        <div className="chathead flex-shrink-0 h-[52px] flex items-center gap-10 px-[24px]_0_[26px] border-b border-line">
          <span className="ttl text-[13.5px] font-medium tracking-[-0.006em] whitespace-nowrap overflow-hidden text-overflow-ellipsis">
            Draft split view <span className="text-meta font-normal">· Delta Supply</span>
          </span>
        </div>
        <div className="scroll flex-1 min-h-0 overflow-y-auto p-[26px]_0_[8px]">
          <div className="thread max-w-[780px] mx-auto p-0_[26px]">
            <div className="msg-user flex justify-end mb-26">
              <div className="bubble max-w-[78%] bg-fill rounded-[14px_14px_4px_14px] p-[11px_15px] text-[14px] leading-[1.5] tracking-[-0.004em] text-ink">
                Draft a termination notice for the Delta Supply agreement. Make the notice mutual, cap liability at 12 months' fees, and keep our house style.
              </div>
            </div>
          </div>
        </div>
        <div className="composer flex-shrink-0 p-[10px]_[26px]_[18px]">
          <div className="inner max-w-[780px] mx-auto">
            <div className="prompt bg-fill rounded-12 flex flex-col p-[12px]_[12px]_[10px]">
              <textarea placeholder="Refine the draft…" rows={1} className="w-full border-none bg-none resize-none outline-none h-[26px] font-sans text-[14px] leading-[1.45] text-ink p-[2px]_[6px]_[0]_[6px]" />
              <div className="prompt-bar flex items-center gap-6 h-[30px]">
                <button className="ask ml-auto h-[28px] px-12 rounded-7 bg-ink text-white font-sans text-[12.5px] tracking-[-0.005em] flex items-center gap-6 hover:bg-hover-dark">
                  Apply to document
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M8 12.6V3.4M4 7.4 8 3.4l4 4" /></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="editor-side flex-1 min-w-0 flex flex-col">
        <div className="editor-header flex-shrink-0 h-[52px] flex items-center justify-between px-26 border-b border-line">
          <div>
            <span className="text-[13px] font-medium text-ink">Termination notice — draft v1</span>
            <Pill variant="green" className="mt-2 inline-flex items-center gap-5 h-[20px] px-7 rounded-5 bg-green-pill-bg border-green-pill-border font-sans text-[11px] font-medium text-green">
              <span className="i w-[5px] h-[5px] rounded-full bg-green" />
              Tracked changes on
            </Pill>
          </div>
          <div className="flex items-center gap-8">
            <Button variant="ghost" size="sm" className="h-[32px] px-12 rounded-6 font-sans text-[13.5px] text-ink border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border">Accept all</Button>
            <Button variant="ghost" size="sm" className="h-[32px] px-12 rounded-6 font-sans text-[13.5px] text-ink border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border">Reject all</Button>
            <Button variant="dark" size="sm" className="h-[32px] px-12 rounded-6 font-sans text-[12.5px] font-medium">Save version</Button>
          </div>
        </div>
        <div className="editor-content flex-1 min-h-0 overflow-y-auto p-32">
          <div className="doc">
            <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
              This Termination Notice is given by <span className="bg-[#DCE9F7] rounded-[2px]">Delta Supply Ltd</span> ("Supplier") to <span className="bg-[#DCE9F7] rounded-[2px]">the Customer</span> ("Customer") in respect of the Supply Agreement dated 14 August 2026 between the parties (the "Agreement").
            </p>
            <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
              <span className="text-[#4E7D68] font-semibold">[New:]</span> Either party may terminate this Agreement on <span className="bg-[#DCE9F7] rounded-[2px]">thirty (30) days'</span> written notice. This replaces the previous asymmetry where the Supplier could terminate on 30 days but the Customer required 90 days.
            </p>
            <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
              <span className="text-[#B23B3B] font-semibold">[Deleted:]</span> The Supplier may terminate this Agreement on thirty (30) days' written notice, and the Customer shall have no claim against the Supplier.
            </p>
            <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
              The aggregate liability of each party under this Agreement shall not exceed the fees paid or payable in the twelve (12) months immediately preceding termination.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
