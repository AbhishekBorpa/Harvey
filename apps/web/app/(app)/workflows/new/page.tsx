"use client";

import * as React from "react";
import { Button } from "@harvey/ui";

const steps = [
  { num: "1", label: "Select documents", done: true },
  { num: "2", label: "Define terms", active: true },
  { num: "3", label: "Review output", disabled: true },
  { num: "4", label: "Run workflow", disabled: true },
];

const terms = [
  { name: "Facility amount", desc: "The total credit facility available", required: true },
  { name: "Pricing", desc: "Interest rate and margin", required: true },
  { name: "Maturity date", desc: "When the facility expires", required: true },
  { name: "Covenants", desc: "Financial and operational covenants", required: false },
  { name: "Governing law", desc: "Jurisdiction governing the agreement", required: true },
  { name: "Guarantors", desc: "Entities guaranteeing the facility", required: false },
];

export default function WorkflowBuilderPage() {
  const [name, setName] = React.useState("Extract terms from credit agreements");
  const [status, setStatus] = React.useState<string | null>(null);

  const publishWorkflow = async () => {
    setStatus("Publishing…");
    const response = await fetch("/api/workflows", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        name: name.trim(),
        definition: {
          steps: terms.map((term) => ({
            name: term.name,
            description: term.desc,
            required: term.required,
          })),
        },
      }),
    });
    const data = await response.json();
    setStatus(response.ok ? "Workflow published" : data.error?.message ?? "Publish failed");
  };
  return (
    <div className="work flex h-screen overflow-hidden">
      <div className="topbar flex-shrink-0 h-[56px] flex items-center gap-10 px-[24px]_0_[20px] border-b border-line">
        <button className="back w-[26px] h-[26px] rounded-6 flex items-center justify-center text-ink2 hover:bg-fill" aria-label="Back">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 3.4 5.4 8l4.6 4.6" />
          </svg>
        </button>
        <div className="crumb flex items-center gap-7 text-[13px] text-faint min-w-0">
          <span>Workflows</span>
          <span>/</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label="Workflow name"
            className="min-w-0 border-0 bg-transparent font-medium text-[13.5px] tracking-[-0.006em] text-ink outline-none"
          />
        </div>
        <div className="topright ml-auto flex items-center gap-8">
          <Button variant="ghost" size="sm" className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border">
            Save
          </Button>
          <Button variant="dark" size="sm" onClick={publishWorkflow} className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium">
            Publish
          </Button>
        </div>
      </div>

      <div className="body flex-1 min-h-0 flex overflow-hidden">
        <nav className="steps w-[196px] shrink-0 p-[22px]_[12px] border-r border-line">
          {steps.map((s) => {
            const done = s.done;
            const active = s.active;
            const disabled = s.disabled;
            return (
              <button
                key={s.label}
                className={`step flex items-center gap-10 w-full h-[32px] px-10 rounded-6 font-sans text-[12.5px] whitespace-nowrap hover:bg-fill transition-colors duration-120 ${
                  active
                    ? "bg-fill font-medium text-ink"
                    : done ? "bg-[#F2F7F3] text-[#4E7D68]" : disabled ? "text-[#ADABA5]" : "text-ink2"
                } ${disabled ? "cursor-not-allowed" : ""}`}
                disabled={disabled}
              >
                <span className={`dot w-[18px] h-[18px] shrink-0 rounded-full border border-[#E3E2DF] flex items-center justify-center text-[10px] text-faint bg-white ${
                  active ? "bg-ink border-ink text-white" : done ? "border-[#CFE3D6] bg-[#F2F7F3] text-[#4E7D68]" : disabled ? "border-[#E3E2DF] text-[#ADABA5]" : ""
                }`}>
                  {done ? "✓" : disabled ? "—" : s.num}
                </span>
                {active || disabled ? <span>{s.label}</span> : null}
              </button>
            );
          })}
        </nav>

        <div className="form flex-1 min-w-0 overflow-y-auto p-[26px]_[30px]_[40px]">
          <h2 className="m-0 text-[16px] font-semibold tracking-[-0.012em]">Define terms</h2>
          {status && <p className="mt-8 mb-12 text-[12px] text-meta">{status}</p>}
          <p className="sub mt-6 mb-22 text-[12.5px] text-meta">
            Select which terms Harvey should extract from each document. Required terms must appear in every document.
          </p>

          <div className="space-y-10">
            {terms.map((term) => (
              <div key={term.name} className="border border-line rounded-10 p-[12px_14px] hover:bg-[#FCFCFB] transition-colors duration-120">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-8">
                    <input type="checkbox" defaultChecked={term.required} className="w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 text-ink focus:ring-0" />
                    <div>
                      <span className="text-[12.5px] font-medium text-ink">{term.name}</span>
                      {term.required && <span className="text-[10px] font-medium text-[#4E7D68] ml-2">required</span>}
                    </div>
                  </div>
                  <span className="text-[11px] text-meta">Column</span>
                </div>
                <p className="text-[11.5px] leading-[1.5] text-meta mb-4">{term.desc}</p>
                <div className="flex items-center gap-6">
                  <input type="text" defaultValue={term.name} className="w-[200px] h-[30px] px-10 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[12px] outline-none" />
                  <Button variant="ghost" size="sm" className="h-[30px] px-8 text-[11px] text-ink2">
                    Test extraction
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-24 border-t border-[#F3F2F0] pt-16">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] text-meta">Output format</span>
              <span className="text-[11px] font-medium text-[#4E7D68]">Review table</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
