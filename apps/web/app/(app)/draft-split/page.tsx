"use client";

import * as React from "react";
import { Button } from "@harvey/ui";
import { Pill } from "@harvey/ui";

export default function DraftSplitViewPage() {
  const [version, setVersion] = React.useState(1);
  const [trackedChanges, setTrackedChanges] = React.useState(true);
  const [changeState, setChangeState] = React.useState<"pending" | "accepted" | "rejected">("pending");
  const [prompt, setPrompt] = React.useState("");
  const [statusNote, setStatusNote] = React.useState<string | null>(null);
  const [extraParagraphs, setExtraParagraphs] = React.useState<string[]>([]);
  const [refinements, setRefinements] = React.useState<Array<{ prompt: string; reply: string }>>([]);

  const handleApply = () => {
    const text = prompt.trim();
    if (!text) return;
    setRefinements((prev) => [
      ...prev,
      { prompt: text, reply: `Applied refinement (“${text}”) to draft v${version}.` },
    ]);
    setExtraParagraphs((prev) => [...prev, `Refinement note: ${text}`]);
    setPrompt("");
    setStatusNote("Updated draft");
  };

  return (
    <main className="main flex-1 min-w-0 flex h-screen overflow-hidden">
      <div className="chat-side w-[calc(50%-12px)] border-r border-line flex flex-col">
        <div className="chathead flex-shrink-0 h-[52px] flex items-center gap-10 px-[24px]_0_[26px] border-b border-line">
          <span className="ttl text-[13.5px] font-medium tracking-[-0.006em] whitespace-nowrap overflow-hidden text-overflow-ellipsis">
            Draft split view
          </span>
        </div>
        <div className="scroll flex-1 min-h-0 overflow-y-auto p-[26px]_0_[8px]">
          <div className="thread max-w-[780px] mx-auto p-0_[26px]">
            <div className="msg-user flex justify-end mb-26">
              <div className="bubble max-w-[78%] bg-fill rounded-[14px_14px_4px_14px] p-[11px_15px] text-[14px] leading-[1.5] tracking-[-0.004em] text-ink">
                Draft a termination notice for the supply agreement. Make the notice mutual, cap liability at 12 months&apos; fees, and keep our house style.
              </div>
            </div>
            {refinements.map((item, idx) => (
              <React.Fragment key={idx}>
                <div className="msg-user flex justify-end mb-16">
                  <div className="bubble max-w-[78%] bg-fill rounded-[14px_14px_4px_14px] p-[11px_15px] text-[14px] leading-[1.5] tracking-[-0.004em] text-ink">
                    {item.prompt}
                  </div>
                </div>
                <div className="mb-20 text-[13.5px] leading-[1.6] text-ink2">{item.reply}</div>
              </React.Fragment>
            ))}
          </div>
        </div>
        <div className="composer flex-shrink-0 p-[10px]_[26px]_[18px]">
          <div className="inner max-w-[780px] mx-auto">
            <div className="prompt bg-fill rounded-12 flex flex-col p-[12px]_[12px]_[10px]">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    handleApply();
                  }
                }}
                placeholder="Refine the draft…"
                rows={1}
                className="w-full border-none bg-none resize-none outline-none h-[26px] font-sans text-[14px] leading-[1.45] text-ink p-[2px]_[6px]_[0]_[6px]"
              />
              <div className="prompt-bar flex items-center gap-6 h-[30px]">
                <button
                  type="button"
                  onClick={handleApply}
                  className="ask ml-auto h-[28px] px-12 rounded-7 bg-ink text-white font-sans text-[12.5px] tracking-[-0.005em] flex items-center gap-6 hover:bg-hover-dark"
                >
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
          <div className="flex items-center gap-8">
            <span className="text-[13px] font-medium text-ink">Termination notice — draft v{version}</span>
            <button type="button" onClick={() => setTrackedChanges((prev) => !prev)}>
              <Pill variant="green" className="inline-flex items-center gap-5 h-[20px] px-7 rounded-5 bg-green-pill-bg border-green-pill-border font-sans text-[11px] font-medium text-green">
                <span className="i w-[5px] h-[5px] rounded-full bg-green" />
                {trackedChanges ? "Tracked changes on" : "Tracked changes off"}
              </Pill>
            </button>
            {statusNote && <span className="text-[11.5px] text-meta">{statusNote}</span>}
          </div>
          <div className="flex items-center gap-8">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setChangeState("accepted");
                setStatusNote("All changes accepted");
              }}
              className="h-[32px] px-12 rounded-6 font-sans text-[13.5px] text-ink border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border"
            >
              Accept all
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setChangeState("rejected");
                setStatusNote("All changes rejected");
              }}
              className="h-[32px] px-12 rounded-6 font-sans text-[13.5px] text-ink border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border"
            >
              Reject all
            </Button>
            <Button
              variant="dark"
              size="sm"
              onClick={() => {
                setVersion((v) => v + 1);
                setStatusNote(`Saved v${version + 1}`);
              }}
              className="h-[32px] px-12 rounded-6 font-sans text-[12.5px] font-medium"
            >
              Save version
            </Button>
          </div>
        </div>
        <div className="editor-content flex-1 min-h-0 overflow-y-auto p-32">
          <div className="doc">
            <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
              This Termination Notice is given by <span className="bg-[#DCE9F7] rounded-[2px]">Supplier</span> (&quot;Supplier&quot;) to <span className="bg-[#DCE9F7] rounded-[2px]">Customer</span> (&quot;Customer&quot;) in respect of the Supply Agreement dated 14 August 2026 between the parties (the &quot;Agreement&quot;).
            </p>
            {changeState !== "rejected" && (
              <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
                {trackedChanges && changeState === "pending" && (
                  <span className="text-[#4E7D68] font-semibold">[New:] </span>
                )}
                Either party may terminate this Agreement on <span className="bg-[#DCE9F7] rounded-[2px]">thirty (30) days&apos;</span> written notice. This replaces the previous asymmetry where the Supplier could terminate on 30 days but the Customer required 90 days.
              </p>
            )}
            {changeState !== "accepted" && (
              <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
                {trackedChanges && changeState === "pending" && (
                  <span className="text-[#B23B3B] font-semibold">[Deleted:] </span>
                )}
                The Supplier may terminate this Agreement on thirty (30) days&apos; written notice, and the Customer shall have no claim against the Supplier.
              </p>
            )}
            <p className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6">
              The aggregate liability of each party under this Agreement shall not exceed the fees paid or payable in the twelve (12) months immediately preceding termination.
            </p>
            {extraParagraphs.map((para, idx) => (
              <p key={idx} className="text-[#22201D] leading-[1.6] text-[13.5px] mb-6 bg-[#F2F7F3] px-8 py-4 rounded-4">
                {para}
              </p>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
