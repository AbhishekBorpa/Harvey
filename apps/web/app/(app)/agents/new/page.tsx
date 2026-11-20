"use client";

import * as React from "react";
import { Button } from "@harvey/ui";

const steps = [
  { num: "1", label: "Details", done: true },
  { num: "2", label: "Instructions", active: true },
  { num: "3", label: "Tools" },
  { num: "4", label: "Knowledge" },
  { num: "5", label: "Triggers" },
  { num: "6", label: "Guardrails" },
];

export default function AgentNewPage() {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [status, setStatus] = React.useState<string | null>(null);
  const [instructions, setInstructions] = React.useState(
    `You are a diligence associate preparing a first-pass summary for the deal team.

1. Read every document in the selected data room folder. Work through them in the order they appear.
2. Group your findings by workstream: corporate, commercial, employment, IP, litigation, tax.
3. For each workstream, summarise the key terms, then list anything that is missing, inconsistent or needs a follow-up question.
4. Cite the document name and page for every factual statement.
5. Return a single summary document with one heading per workstream. Do not include a conclusion.

If a document cannot be read, list it under "Not reviewed" with the reason. Do not guess.`
  );

  const publishAgent = async () => {
    if (!name.trim() || !instructions.trim()) {
      setStatus("Name and instructions are required.");
      return;
    }
    setStatus("Publishing…");
    const response = await fetch("/api/agents", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        name: name.trim(),
        instructions: instructions.trim(),
        config: { description: description.trim(), status: "published" },
      }),
    });
    const data = await response.json();
    setStatus(response.ok ? "Agent published" : data.error?.message ?? "Publish failed");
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
          <span>Agents</span>
          <span>/</span>
          <b className="font-medium text-[13.5px] tracking-[-0.006em] text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">New agent</b>
        </div>
        <span className="draft inline-flex items-center gap-5 h-[20px] px-7 rounded-5 border border-[#E3E2DF] bg-white font-sans text-[11px] text-[#6E6C68]">
          <span className="i w-[5px] h-[5px] rounded-full bg-[#B7B5B0]" />
          Draft
        </span>
        <div className="topright ml-auto flex items-center gap-8">
          <Button variant="ghost" size="sm" className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-[#FCFCFB] hover:border-[#E2E1DE]">
            Test run
          </Button>
          <Button variant="dark" size="sm" onClick={publishAgent} className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium">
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
          <h2 className="m-0 text-[16px] font-semibold tracking-[-0.012em]">Instructions</h2>
          {status && <p className="mt-8 mb-12 text-[12px] text-meta">{status}</p>}
          <p className="sub mt-6 mb-22 text-[12.5px] text-meta">
            Tell the agent what to do, what to read and what to return. Keep it specific.
          </p>

          <div className="field mb-18">
            <label htmlFor="name" className="block text-[12px] font-medium text-ink2 mb-6">Agent name</label>
            <input id="name" value={name} onChange={(event) => setName(event.target.value)} className="inp w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none" />
          </div>

          <div className="field mb-18">
            <label htmlFor="desc" className="block text-[12px] font-medium text-ink2 mb-6">Description</label>
            <input id="desc" value={description} onChange={(event) => setDescription(event.target.value)} className="inp w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none" />
          </div>

          <div className="field mb-18">
            <label htmlFor="ins" className="block text-[12px] font-medium text-ink2 mb-6">Instructions</label>
            <textarea
              id="ins"
              defaultValue={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="inp w-full border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none p-[10px_11px] leading-[1.62] resize-vertical min-h-[238px]"
            />
            <div className="hint mt-5 text-[11.5px] text-faint">
              Available variables: {"{{matter}}, {{folder}}, {{date}}"}. Type / to insert a saved prompt.
            </div>
            <div className="chips flex flex-wrap gap-6 mt-8">
              {["{matter}", "{folder}", "{date}"].map((v) => (
                <span key={v} className="chip inline-flex items-center gap-5 h-[24px] px-9 rounded-6 bg-fill font-sans text-[11.5px] text-ink2">
                  <b className="font-semibold text-ink">{v}</b>
                </span>
              ))}
            </div>
          </div>

          <div className="row2 flex gap-14">
            <div className="field flex-1 mb-18">
              <label htmlFor="model" className="block text-[12px] font-medium text-ink2 mb-6">Model</label>
              <div className="sel relative">
                <select id="model" className="w-full h-[34px] pr-30 pl-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] appearance-none outline-none">
                  <option>Harvey default</option>
                  <option>Fast</option>
                  <option>Deep reasoning</option>
                </select>
                <span className="absolute right-12 top-[14px] w-[7px] h-[7px] border-r-[1.5px] border-b-[1.5px] border-[#8B8985] rotate-45" />
              </div>
            </div>
            <div className="field flex-1 mb-18">
              <label htmlFor="out" className="block text-[12px] font-medium text-ink2 mb-6">Output</label>
              <div className="sel relative">
                <select id="out" className="w-full h-[34px] pr-30 pl-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] appearance-none outline-none">
                  <option>Document</option>
                  <option>Review table</option>
                  <option>Email</option>
                </select>
                <span className="absolute right-12 top-[14px] w-[7px] h-[7px] border-r-[1.5px] border-b-[1.5px] border-[#8B8985] rotate-45" />
              </div>
            </div>
          </div>
        </div>

        <aside className="preview w-[326px] shrink-0 border-l border-line bg-[#FCFCFB] p-[22px_18px] overflow-y-auto">
          <h3 className="m-0 mb-4 text-[12.5px] font-semibold">Test run</h3>
          <p className="p m-0 mb-14 text-[11.5px] text-meta leading-[1.5]">
            Runs the draft against a matter you have access to. Nothing is sent or written until you approve.
          </p>
          <div className="runbox bg-white border border-line rounded-10 p-[11px_12px]">
            <div className="q text-[12px] text-ink2 leading-[1.5]">Delta Supply · data room</div>
            <div className="steps-mini mt-10 pt-9 border-t border-[#F3F2F0] flex flex-col gap-7">
              <div className="sm ok flex items-center gap-8 text-[11.5px] text-[#4E7D68]">
                <span className="i w-[5px] h-[5px] rounded-full bg-[#4E7D68]" />
                Read 42 documents
              </div>
              <div className="sm ok flex items-center gap-8 text-[11.5px] text-[#4E7D68]">
                <span className="i w-[5px] h-[5px] rounded-full bg-[#4E7D68]" />
                Grouped by 6 workstreams
              </div>
              <div className="sm flex items-center gap-8 text-[11.5px] text-meta">
                <span className="i w-[5px] h-[5px] rounded-full bg-[#C9C7C2]" />
                Drafting summary…
              </div>
            </div>
          </div>
          <div className="summary mt-16 pt-14 border-t border-line">
            {[
              ["Tools", "3"],
              ["Sources", "2"],
              ["Trigger", "Manual"],
              ["Runs", "0"],
            ].map(([label, value]) => (
              <div key={label} className="srow flex justify-between text-[12px] text-meta py-5">
                <span>{label}</span>
                <b className="font-medium text-ink">{value}</b>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
