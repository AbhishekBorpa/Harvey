"use client";

import * as React from "react";
import { Button } from "@harvey/ui";

const steps = [
  { num: "✓", label: "Details", done: true },
  { num: "2", label: "Instructions", done: true },
  { num: "3", label: "Tools", active: true },
  { num: "4", label: "Knowledge" },
  { num: "5", label: "Triggers" },
  { num: "6", label: "Guardrails" },
];

const tools = [
  { name: "Read document", enabled: true, desc: "Read any document in the matter" },
  { name: "Search matter", enabled: true, desc: "Keyword + vector search across the matter" },
  { name: "Web search", enabled: false, desc: "Search the open web" },
  { name: "Send email", enabled: false, desc: "Send email as the invoking user" },
  { name: "Create document", enabled: false, desc: "Create a new document in the matter" },
  { name: "Export table", enabled: false, desc: "Export review table to Excel" },
];

export default function AgentBuilderPage() {
  return (
    <div className="work flex h-screen overflow-hidden">
      <div className="topbar flex-shrink-0 h-[56px] flex items-center gap-10 px-[24px]_0_[20px] border-b border-line">
        <button className="back w-[26px] h-[26px] rounded-6 flex items-center justify-center text-ink2 hover:bg-fill" aria-label="Back">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 3.4 5.4 8l4.6 4.6" />
          </svg>
        </button>
        <div className="crumb flex items-center gap-7 text-[13px] text-faint min-w-0">
          <span>Agents</span>
          <span>/</span>
          <b className="font-medium text-[13.5px] tracking-[-0.006em] text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">Contract deviation check</b>
        </div>
        <span className="draft inline-flex items-center gap-5 h-[20px] px-7 rounded-5 border border-[#E3E2DF] bg-white font-sans text-[11px] text-[#6E6C68]">
          <span className="i w-[5px] h-[5px] rounded-full bg-[#B7B5B0]" />
          Draft
        </span>
        <div className="topright ml-auto flex items-center gap-8">
          <Button variant="ghost" size="sm" className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-[#FCFCFB] hover:border-[#E2E1DE]">
            Test run
          </Button>
          <Button variant="dark" size="sm" className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium">
            Publish
          </Button>
        </div>
      </div>

      <div className="body flex-1 min-h-0 flex overflow-hidden">
        <nav className="steps w-[196px] shrink-0 p-[22px]_[12px] border-r border-line">
          {steps.map((s) => {
            const done = s.done;
            const active = s.active;
            return (
              <button
                key={s.label}
                className={`step flex items-center gap-10 w-full h-[32px] px-10 rounded-6 font-sans text-[12.5px] text-ink2 whitespace-nowrap hover:bg-fill ${
                  active
                    ? "bg-fill font-medium text-ink"
                    : done ? "bg-[#F2F7F3] text-[#4E7D68]" : ""
                }`}
              >
                <span className={`dot w-[18px] h-[18px] shrink-0 rounded-full border border-[#E3E2DF] flex items-center justify-center text-[10px] text-faint bg-white ${
                  active ? "bg-ink border-ink text-white" : done ? "border-[#CFE3D6] bg-[#F2F7F3] text-[#4E7D68]" : ""
                }`}>
                  {done ? "✓" : s.num}
                </span>
                {active ? <span>{s.label}</span> : null}
              </button>
            );
          })}
        </nav>

        <div className="form flex-1 min-w-0 overflow-y-auto p-[26px]_[30px]_[40px]">
          <h2 className="m-0 text-[16px] font-semibold tracking-[-0.012em]">Tools</h2>
          <p className="sub mt-6 mb-22 text-[12.5px] text-meta">
            Choose which tools the agent can use. Read-only tools run freely; write/send/delete require human confirmation.
          </p>

          {tools.map((tool) => (
            <div
              key={tool.name}
              className="field mb-14 border border-line rounded-10 p-[12px_14px] hover:bg-[#FCFCFB] transition-colors duration-120"
            >
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-8">
                  <input
                    type="checkbox"
                    defaultChecked={tool.enabled}
                    className="w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 text-ink focus:ring-0"
                  />
                  <span className="text-[12.5px] font-medium text-ink">{tool.name}</span>
                </div>
                <span className={`text-[11px] ${tool.enabled ? "text-[#4E7D68] font-medium" : "text-[#ADABA5]"}`}>
                  {tool.enabled ? "Read-only" : "Disabled"}
                </span>
              </div>
              <p className="text-[11.5px] leading-[1.5] text-meta mb-6">{tool.desc}</p>
              {!tool.enabled && (
                <div className="text-[11px] text-meta">
                  Write/send/delete tools require an approval gate before they can run.
                </div>
              )}
            </div>
          ))}

          <div className="mt-24 border-t border-[#F3F2F0] pt-16">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] text-meta">Approval required for writes</span>
              <span className="text-[11px] font-medium text-[#4E7D68]">On</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
