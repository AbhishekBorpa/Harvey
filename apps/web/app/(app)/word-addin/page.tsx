"use client";

import * as React from "react";

const ORIGINAL_CLAUSE =
  "12.4 Notwithstanding clause 12.1, the Supplier may terminate this Agreement on thirty (30) days’ written notice, and the Customer shall have no claim against the Supplier in respect of any loss arising from such termination, whether direct or indirect, and including any loss of profit, loss of revenue or loss of anticipated savings.";

const REWRITTEN_CLAUSE =
  "12.4 Either party may terminate this Agreement on thirty (30) days’ written notice. Neither party shall be liable to the other for any loss arising from such termination, save that each party’s aggregate liability under this Agreement shall not exceed the fees paid or payable in the twelve (12) months immediately preceding termination.";

export default function WordAddInPage() {
  const [clauseText, setClauseText] = React.useState(ORIGINAL_CLAUSE);
  const [insertedClause, setInsertedClause] = React.useState<string | null>(null);
  const [selectionActive, setSelectionActive] = React.useState(true);
  const [scope, setScope] = React.useState<"selection" | "document">("selection");
  const [prompt, setPrompt] = React.useState("");
  const [actionNote, setActionNote] = React.useState<string | null>(null);
  const [extraMessages, setExtraMessages] = React.useState<Array<{ role: "user" | "assistant"; text: string }>>([]);

  const handleSend = (textOverride?: string) => {
    const q = (textOverride ?? prompt).trim();
    if (!q) return;
    const contextLabel = scope === "selection" ? "clause 12.4" : "Termination section";
    setExtraMessages((prev) => [
      ...prev,
      { role: "user", text: q },
      {
        role: "assistant",
        text: `Reviewed ${contextLabel} against your request (“${q}”). Clause 12.4 currently gives Supplier a unilateral 30-day termination right with a total liability exclusion; use “Replace selection” above to apply the mutual 12-month cap.`,
      },
    ]);
    if (!textOverride) setPrompt("");
  };

  return (
    <div className="stage flex h-screen overflow-hidden">
      <div className="page flex-1 min-w-0 flex justify-center p-[26px]_[24px] overflow-hidden" aria-hidden="true">
        <div className="sheet w-[min(620px,100%)] bg-white shadow-[0_1px_3px_rgba(0,0,0,.14)] p-[38px]_[46px] text-[#3A3937]">
          <h1 className="m-0 mb-14 text-[14px] font-semibold text-[#22201D]">12. Termination</h1>
          <p className="m-0 mb-11 text-[12px] leading-[1.75] text-[#4A4845]">
            12.1 Either party may terminate this Agreement by giving not less than ninety (90) days’ written notice to the other party.
          </p>
          <p className="m-0 mb-11 text-[12px] leading-[1.75] text-[#4A4845]">
            12.2 Either party may terminate this Agreement with immediate effect if the other party commits a material breach of any of its obligations and fails to remedy that breach within thirty (30) days of written notice of the breach.
          </p>
          <p className="m-0 mb-11 text-[12px] leading-[1.75] text-[#4A4845]">
            <span className={selectionActive ? "sel bg-[#DCE9F7] rounded-[2px]" : ""}>{clauseText}</span>
          </p>
          {insertedClause && (
            <p className="m-0 mb-11 text-[12px] leading-[1.75] text-[#4A4845] bg-[#F2F7F3] px-6 py-4 rounded-4">
              {insertedClause}
            </p>
          )}
          <p className="m-0 mb-11 text-[12px] leading-[1.75] text-[#B7B5B0] ghost">12.5 On termination, clauses 8 (Confidentiality), 11 (Indemnity) and 14 (Governing law) shall survive.</p>
          <p className="m-0 text-[12px] leading-[1.75] text-[#B7B5B0] ghost">12.6 Any termination under this clause is without prejudice to any rights accrued before termination.</p>
        </div>
      </div>

      <aside className="pane w-[352px] shrink-0 bg-white border-l border-[#E2E1DE] flex flex-col h-screen">
        <div className="phead flex-shrink-0 h-[48px] flex items-center gap-9 px-14 border-b border-[#ECEBE9]">
          <span className="mark w-[22px] h-[22px] rounded-6 bg-[#100F0C] flex items-center justify-center">
            <svg width="13" height="13" viewBox="0 0 16 16" stroke="#fff" strokeWidth="1.3" strokeLinecap="round">
              <path d="M8 4.4v7.2M4.4 8h7.2M5.6 5.6l4.8 4.8M10.4 5.6 5.6 10.4" />
            </svg>
          </span>
          <b className="text-[13px] font-semibold tracking-[-0.012em]">Harvey</b>
          <span className="chip text-[10px] text-[#706D66] bg-[#F6F5F4] rounded-4 p-[1px_6px]">In Word</span>
          <div className="right ml-auto flex items-center gap-2">
            <button className="ibtn w-[26px] h-[26px] rounded-6 flex items-center justify-center text-[#524F49] hover:bg-[#F6F5F4]" aria-label="History">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2.6 8a5.4 5.4 0 1 1 1.6 3.8" />
                <path d="M2.4 2.6v3h3" />
                <path d="M8 5.4V8l2 1.3" />
              </svg>
            </button>
            <button className="ibtn w-[26px] h-[26px] rounded-6 flex items-center justify-center text-[#524F49] hover:bg-[#F6F5F4]" aria-label="Close">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
        </div>

        <div className="ctxbar flex-shrink-0 h-[32px] flex items-center gap-7 px-14 bg-[#FAFAF9] border-b border-[#ECEBE9] text-[11px] text-[#706D66]">
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <path d="M3 3.4h10M3 8h10M3 12.6h6" />
          </svg>
          <span>
            {selectionActive ? (
              <>Selected · <b className="text-[#524F49] font-medium">clause 12.4</b> · {clauseText.split(/\s+/).length} words</>
            ) : (
              "Whole document · Section 12"
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectionActive((prev) => !prev);
              setScope((prev) => (prev === "selection" ? "document" : "selection"));
            }}
            className="x ml-auto text-[#ADABA5] hover:text-[#524F49]"
          >
            {selectionActive ? "Clear" : "Select 12.4"}
          </button>
        </div>

        <div className="scroll flex-1 min-h-0 overflow-y-auto p-14">
          <div className="msg mb-14">
            <div className="who flex items-center gap-6 text-[10.5px] text-[#ADABA5] mb-5">
              <span>You</span>
            </div>
            <div className="bub bg-[#F6F5F4] rounded-10 p-[9px]_[11px] text-[12.5px] leading-[1.5] text-[#100F0C]">
              Rewrite this clause so the cap on liability is mutual, and cap it at 12 months’ fees. Keep our house style.
            </div>
          </div>

          <div className="msg mb-14">
            <div className="who flex items-center gap-6 text-[10.5px] text-[#ADABA5] mb-5">
              <svg width="11" height="11" viewBox="0 0 16 16" stroke="#100F0C" strokeWidth="1.4" strokeLinecap="round">
                <path d="M8 4.4v7.2M4.4 8h7.2M5.6 5.6l4.8 4.8M10.4 5.6 5.6 10.4" />
              </svg>
              Harvey
            </div>
            <div className="ai text-[#22201D] text-[12.5px] leading-[1.6]">
              <p className="m-0 mb-9">Rewritten so the notice period and the liability position are symmetric, with liability capped at 12 months’ fees on both sides:</p>
              <div className="rewrite border border-[#ECEBE9] border-l-[3px] border-l-[#4E7D68] rounded-6 bg-[#FBFDFB] p-[9px]_[11px] text-[12px] leading-[1.55] text-[#524F49] mb-9">
                12.4 Either party may terminate this Agreement on thirty (30) days’ written notice. Neither party shall be liable to the other for any loss arising from such termination, save that each party’s aggregate liability under this Agreement shall not exceed the fees paid or payable in the twelve (12) months immediately preceding termination.
              </div>
              <p className="m-0 text-[#706D66] text-[11.5px]">Three changes: notice now mutual, the exclusion is mutual, and a 12-month fee cap replaces the total exclusion.</p>
              <div className="acts flex flex-wrap gap-6 mt-9">
                <button
                  type="button"
                  onClick={() => {
                    setClauseText(REWRITTEN_CLAUSE);
                    setActionNote("Replaced clause 12.4");
                  }}
                  className="ab dark h-[26px] px-9 rounded-6 font-sans text-[11.5px] font-medium bg-[#100F0C] text-white hover:bg-[#26241F] flex items-center gap-5"
                >
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 12.6V3.4M4 7.4 8 3.4l4 4" />
                  </svg>
                  Replace selection
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInsertedClause(REWRITTEN_CLAUSE.replace(/^12\.4/, "12.4(a)"));
                    setActionNote("Inserted below clause 12.4");
                  }}
                  className="ab ghost h-[26px] px-9 rounded-6 font-sans text-[11.5px] font-medium border border-[#ECEBE9] text-[#524F49] bg-white hover:bg-[#FAFAF9]"
                >
                  Insert below
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(REWRITTEN_CLAUSE).catch(() => {});
                    setActionNote("Copied rewrite");
                  }}
                  className="ab ghost h-[26px] px-9 rounded-6 font-sans text-[11.5px] font-medium border border-[#ECEBE9] text-[#524F49] bg-white hover:bg-[#FAFAF9]"
                >
                  Copy
                </button>
                {actionNote && <span className="text-[11px] text-[#4E7D68] self-center ml-4">{actionNote}</span>}
              </div>
            </div>
          </div>

          {extraMessages.map((msg, idx) => (
            <div key={idx} className="msg mb-14">
              <div className="who flex items-center gap-6 text-[10.5px] text-[#ADABA5] mb-5">
                <span>{msg.role === "user" ? "You" : "Harvey"}</span>
              </div>
              <div className={msg.role === "user" ? "bub bg-[#F6F5F4] rounded-10 p-[9px]_[11px] text-[12.5px] leading-[1.5] text-[#100F0C]" : "ai text-[#22201D] text-[12.5px] leading-[1.6]"}>
                {msg.text}
              </div>
            </div>
          ))}
        </div>

        <div className="quick flex gap-6 px-14 pb-10 flex-wrap">
          {[
            "Explain this clause",
            "Flag off-market terms",
            "Check against playbook",
          ].map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => handleSend(label)}
              className="qb h-[26px] px-9 rounded-[20px] border border-[#ECEBE9] font-sans text-[11.5px] text-[#524F49] bg-white hover:bg-[#FAFAF9]"
            >
              {label}
            </button>
          ))}
        </div>

        <div className="composer flex-shrink-0 p-[0]_[12px]_[12px]">
          <div className="box bg-[#F6F5F4] rounded-10 p-[9px]_[10px]_[7px]">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey || !e.shiftKey) && e.key === "Enter") {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask about this document…"
              rows={2}
              className="w-full border-none bg-none resize-none outline-none h-[34px] font-sans text-[12.5px] leading-[1.45] text-[#100F0C] p-0"
            />
            <div className="bar flex items-center gap-6 mt-4">
              <button
                type="button"
                onClick={() => {
                  setScope("selection");
                  setSelectionActive(true);
                }}
                className={`tg flex items-center gap-5 h-[22px] px-8 rounded-[20px] border font-sans text-[11px] ${
                  scope === "selection"
                    ? "bg-[#EAF2EC] border-[#CFE3D6] text-[#3E6B52]"
                    : "border-[#ECEBE9] text-[#524F49] bg-white hover:bg-[#FAFAF9]"
                }`}
              >
                {scope === "selection" && (
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                    <path d="M3 8.2 6.2 11.4 13 4.6" />
                  </svg>
                )}
                Selection
              </button>
              <button
                type="button"
                onClick={() => setScope("document")}
                className={`tg flex items-center gap-5 h-[22px] px-8 rounded-[20px] border font-sans text-[11px] ${
                  scope === "document"
                    ? "bg-[#EAF2EC] border-[#CFE3D6] text-[#3E6B52]"
                    : "border-[#ECEBE9] text-[#524F49] bg-white hover:bg-[#FAFAF9]"
                }`}
              >
                Whole document
              </button>
              <button
                type="button"
                onClick={() => handleSend()}
                className="send ml-auto w-[26px] h-[26px] rounded-7 bg-[#100F0C] text-white flex items-center justify-center"
                aria-label="Send"
              >
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 12.6V3.4M4 7.4 8 3.4l4 4" />
                </svg>
              </button>
            </div>
          </div>
          <div className="foot text-center text-[10px] text-[#ADABA5] mt-7">
            Harvey can make mistakes. Check important information.
          </div>
        </div>
      </aside>
    </div>
  );
}
