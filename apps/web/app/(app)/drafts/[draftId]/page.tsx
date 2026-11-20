"use client";

import * as React from "react";
import { Button } from "@harvey/ui";
import { Pill } from "@harvey/ui";

const edits = [
  { author: "Abhishek Kuntal", time: "2 min ago", change: "Liability cap changed from unlimited to 12 months' fees", type: "modified" },
  { author: "Rachel Stone", time: "5 min ago", change: "Notice period made mutual (30 days both ways)", type: "modified" },
  { author: "Michael Turner", time: "12 min ago", change: "Termination clause 12.4 added", type: "inserted" },
];

export default function DraftEditorPage() {
  return (
    <main className="main flex-1 min-w-0 flex h-screen overflow-hidden">
      <div className="editor-header flex-shrink-0 h-[52px] flex items-center justify-between px-26 border-b border-line">
        <div>
          <span className="text-[13px] font-medium text-ink">Termination notice — draft v1</span>
          <Pill variant="green" className="mt-2 inline-flex items-center gap-5 h-[20px] px-7 rounded-5 bg-green-pill-bg border-green-pill-border font-sans text-[11px] font-medium text-green">
            <span className="i w-[5px] h-[5px] rounded-full bg-green" />
            Tracked changes on
          </Pill>
        </div>
        <div className="flex items-center gap-8">
          <Button variant="ghost" size="sm" className="h-[32px] px-12 rounded-6 font-sans text-[13.5px] text-ink border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border">
            Accept all
          </Button>
          <Button variant="ghost" size="sm" className="h-[32px] px-12 rounded-6 font-sans text-[13.5px] text-ink border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border">
            Reject all
          </Button>
          <Button variant="dark" size="sm" className="h-[32px] px-12 rounded-6 font-sans text-[12.5px] font-medium">
            Save version
          </Button>
        </div>
      </div>

      <div className="editor-body flex-1 min-h-0 flex overflow-hidden">
        <div className="doc-view flex-1 min-w-0 flex flex-col border-r border-line">
          <div className="toolbar flex-shrink-0 h-[40px] flex items-center justify-between px-16 border-b border-line">
            <div className="flex items-center gap-8">
              <span className="text-[11px] text-faint">Page 1 of 4</span>
              <span className="w-[1px] h-[12px] bg-[#ECEBE9] mx-4" />
              <span className="text-[11px] text-faint">1,240 words</span>
            </div>
            <div className="flex items-center gap-6">
              <Button variant="ghost" size="sm" className="h-[28px] px-8 text-[11.5px]">
                Comment
              </Button>
              <Button variant="ghost" size="sm" className="h-[28px] px-8 text-[11.5px]">
                Compare
              </Button>
            </div>
          </div>
          <div className="doc-content flex-1 min-h-0 overflow-y-auto p-32">
            <div className="doc max-w-none">
              <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
                This Termination Notice is given by <span className="bg-[#DCE9F7] rounded-[2px]">Delta Supply Ltd</span> ("Supplier") to <span className="bg-[#DCE9F7] rounded-[2px]">the Customer</span> ("Customer") in respect of the Supply Agreement dated 14 August 2026 between the parties (the "Agreement").
              </p>
              <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
                <span className="bg-[#E7F5EC] border border-[#4E7D68] rounded-[2px]">[New:]</span> Either party may terminate this Agreement on <span className="bg-[#E7F5EC] border border-[#4E7D68] rounded-[2px]">thirty (30) days'</span> written notice. This replaces the previous asymmetry where the Supplier could terminate on 30 days but the Customer required 90 days.
              </p>
              <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
                <span className="line-through bg-[#FDF3F4] border border-[#B23B3B] rounded-[2px]">[Deleted:]</span> The Supplier may terminate this Agreement on thirty (30) days' written notice, and the Customer shall have no claim against the Supplier.
              </p>
              <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
                The aggregate liability of each party under this Agreement shall not exceed <span className="bg-[#E7F5EC] border border-[#4E7D68] rounded-[2px]">the fees paid or payable in the twelve (12) months immediately preceding termination</span>.
              </p>
              <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
                <span className="bg-[#E7F5EC] border border-[#4E7D68] rounded-[2px]">[Inserted: This liability cap is mutual and applies equally to both parties.]</span>
              </p>
            </div>
          </div>
        </div>

        <div className="changes-panel w-[340px] shrink-0 flex flex-col border-l border-line bg-white">
          <div className="panel-header flex-shrink-0 h-[40px] flex items-center justify-between px-16 border-b border-line">
            <span className="text-[12px] font-semibold text-ink">Changes (3)</span>
            <span className="text-[11px] text-faint">3 of 3 accepted</span>
          </div>
          <div className="changes-list flex-1 min-h-0 overflow-y-auto p-12">
            {edits.map((e) => (
              <div key={e.change} className="mb-10">
                <div className="flex items-center gap-6 mb-2">
                  <span className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${e.type === "modified" ? "bg-[#FBFDFB] text-[#4E7D68] border border-[#CFE3D6]" : e.type === "inserted" ? "bg-[#FBFDFB] text-[#4E7D68] border border-[#CFE3D6]" : "bg-[#FDF3F4] text-[#B23B3B] border border-[#F7E3E6]"}`}>
                    {e.type}
                  </span>
                  <span className="ml-auto text-[10px] text-faint">{e.time}</span>
                </div>
                <p className="text-[11.5px] leading-[1.5] text-ink2">{e.change}</p>
                <div className="flex items-center gap-4 mt-3">
                  <Button variant="ghost" size="sm" className="h-[26px] px-6 text-[11px]">
                    Accept
                  </Button>
                  <Button variant="ghost" size="sm" className="h-[26px] px-6 text-[11px]">
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="panel-footer flex-shrink-0 border-t border-line p-12">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-faint">All changes reviewed</span>
              <Button variant="dark" size="sm" className="h-[28px] px-10 text-[11.5px]">
                Apply to document
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
