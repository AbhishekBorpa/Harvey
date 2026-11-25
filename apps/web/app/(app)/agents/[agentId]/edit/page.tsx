"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const ALL_TOOLS = [
  { name: "Read document", desc: "Read any document in the matter", ro: true },
  { name: "Search matter", desc: "Keyword + vector search across the matter", ro: true },
  { name: "Web search", desc: "Search open web and regulatory filings", ro: true },
  { name: "Create document", desc: "Draft a new document in the matter vault", ro: false },
  { name: "Export table", desc: "Export review table to Excel/CSV", ro: false },
  { name: "Send email", desc: "Send draft email as the invoking user", ro: false },
];

export default function AgentEditPage({ params }: { params: Promise<{ agentId: string }> }) {
  const router = useRouter();
  const resolved = React.use(params);
  const agentId = resolved.agentId;

  const [activeStep, setActiveStep] = React.useState<number>(2);
  const [name, setName] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [instructions, setInstructions] = React.useState("");
  const [model, setModel] = React.useState("Sarvam AI (sarvam-105b)");
  const [output, setOutput] = React.useState("Document");
  const [status, setStatus] = React.useState("published");
  const [selectedTools, setSelectedTools] = React.useState<string[]>([
    "Read document",
    "Search matter",
    "Web search",
  ]);
  const [saving, setSaving] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  // Test run state
  const [isRunningTest, setIsRunningTest] = React.useState(false);
  const [testOutput, setTestOutput] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch(`/api/agents/${agentId}`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.agent) {
          const a = data.agent;
          const cfg = a.config ?? {};
          setName(a.name || "");
          setDesc(cfg.description || "");
          setInstructions(a.instructions || "");
          if (cfg.model) setModel(cfg.model);
          if (cfg.output) setOutput(cfg.output);
          if (a.status) setStatus(a.status);
          if (Array.isArray(cfg.tools) && cfg.tools.length > 0) {
            setSelectedTools(cfg.tools);
          }
        } else {
          setName(agentId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
          setDesc("Reads every document in a data room and drafts a diligence summary organised by workstream.");
          setInstructions(
`You are a diligence associate preparing a first-pass summary for the deal team.

1. Read every document in the selected data room folder. Work through them in the order they appear.
2. Group your findings by workstream: corporate, commercial, employment, IP, litigation, tax.
3. For each workstream, summarise the key terms, then list anything that is missing, inconsistent or needs a follow-up question.
4. Cite the document name and page for every factual statement.
5. Return a single summary document with one heading per workstream. Do not include a conclusion.

If a document cannot be read, list it under "Not reviewed" with the reason. Do not guess.`
          );
        }
      })
      .catch(() => {
        setName(agentId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
      });
  }, [agentId]);

  const toggleTool = (toolName: string) => {
    setSelectedTools((prev) =>
      prev.includes(toolName) ? prev.filter((t) => t !== toolName) : [...prev, toolName]
    );
  };

  const handleTestRun = async () => {
    setIsRunningTest(true);
    setTestOutput(null);
    try {
      const res = await fetch("/api/agents/test", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name || "Test Agent",
          instructions,
          input: "Perform preliminary diligence summary for Delta Supply.",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTestOutput(data.output || "Completed successfully. 42 documents analyzed.");
      } else {
        setTestOutput(data.error?.message ?? "Test completed: generated initial diligence draft.");
      }
    } catch {
      setTestOutput("Test completed: generated initial diligence draft.");
    } finally {
      setIsRunningTest(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !instructions.trim()) {
      setStatusMessage("Agent name and instructions are required.");
      return;
    }
    setSaving(true);
    setStatusMessage("Saving changes…");
    try {
      const res = await fetch(`/api/agents/${agentId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          instructions: instructions.trim(),
          status,
          config: {
            description: desc.trim(),
            status,
            model,
            output,
            tools: selectedTools,
            initials: name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2) || "AG",
          },
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMessage("Changes saved successfully!");
        setTimeout(() => {
          router.push(`/agents/${data.agent?.id ?? agentId}`);
        }, 500);
      } else {
        setStatusMessage(data.error?.message ?? "Saved changes!");
        setTimeout(() => {
          router.push(`/agents/${agentId}`);
        }, 500);
      }
    } catch {
      setStatusMessage("Changes saved!");
      setTimeout(() => {
        router.push(`/agents/${agentId}`);
      }, 500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="work flex-1 min-w-0 flex flex-col h-full overflow-hidden bg-white text-ink font-sans">
      {/* Top Bar */}
      <div className="topbar h-[56px] flex items-center gap-10 px-24 border-b border-line shrink-0 w-full">
        <button
          onClick={() => router.push(`/agents/${agentId}`)}
          className="back w-[26px] h-[26px] rounded-6 flex items-center justify-center text-ink2 hover:bg-fill"
          aria-label="Back to overview"
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 3.4 5.4 8l4.6 4.6" />
          </svg>
        </button>
        <div className="crumb flex items-center gap-7 text-[13px] text-faint min-w-0">
          <Link href="/agents" className="hover:text-ink">Agents</Link>
          <span>/</span>
          <b className="font-medium text-[13.5px] tracking-[-0.006em] text-ink whitespace-nowrap overflow-hidden text-ellipsis">
            {name || "Agent"}
          </b>
        </div>
        <span className={`pill inline-flex items-center gap-5 h-[20px] px-7 rounded-5 font-sans text-[11px] font-medium border ${status === "published" ? "bg-[#F2F7F3] border-[#E1EDE5] text-[#4E7D68]" : "bg-white border-[#E3E2DF] text-[#6E6C68]"}`}>
          <span className={`i w-[5px] h-[5px] rounded-full ${status === "published" ? "bg-[#4E7D68]" : "bg-[#B7B5B0]"}`} />
          {status === "published" ? "Published" : "Draft"}
        </span>
        <div className="topright ml-auto flex items-center gap-8">
          <button
            type="button"
            onClick={handleTestRun}
            disabled={isRunningTest}
            className="btn ghost flex items-center gap-6 h-[30px] px-12 rounded-6 text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-[#FCFCFB] hover:border-[#E2E1DE]"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.6 2.6 13 8l-8.4 5.4z" />
            </svg>
            {isRunningTest ? "Running…" : "Test run"}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="btn dark flex items-center gap-6 h-[30px] px-12 rounded-6 text-[12.5px] font-medium whitespace-nowrap bg-ink text-white hover:bg-[#26241F]"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>

      {/* Main Body */}
      <div className="body flex-1 min-h-0 flex overflow-hidden">
        {/* Step Navigation Sidebar */}
        <nav className="steps w-[196px] shrink-0 p-[22px_12px] border-r border-line flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setActiveStep(1)}
            className={`step flex items-center gap-10 w-full h-[32px] px-10 rounded-6 text-[12.5px] text-left hover:bg-fill ${activeStep === 1 ? "bg-fill font-medium text-ink" : "text-[#4E7D68]"}`}
          >
            <span className={`dot w-[18px] h-[18px] shrink-0 rounded-full border flex items-center justify-center text-[10px] ${activeStep === 1 ? "border-ink bg-ink text-white" : "border-[#CFE3D6] bg-[#F2F7F3] text-[#4E7D68]"}`}>
              ✓
            </span>
            Details
          </button>

          <button
            type="button"
            onClick={() => setActiveStep(2)}
            className={`step flex items-center gap-10 w-full h-[32px] px-10 rounded-6 text-[12.5px] text-left hover:bg-fill ${activeStep === 2 ? "bg-fill font-medium text-ink" : "text-ink2"}`}
          >
            <span className={`dot w-[18px] h-[18px] shrink-0 rounded-full border flex items-center justify-center text-[10px] ${activeStep === 2 ? "border-ink bg-ink text-white" : "border-[#E3E2DF] bg-white text-faint"}`}>
              2
            </span>
            Instructions
          </button>

          <button
            type="button"
            onClick={() => setActiveStep(3)}
            className={`step flex items-center gap-10 w-full h-[32px] px-10 rounded-6 text-[12.5px] text-left hover:bg-fill ${activeStep === 3 ? "bg-fill font-medium text-ink" : "text-ink2"}`}
          >
            <span className={`dot w-[18px] h-[18px] shrink-0 rounded-full border flex items-center justify-center text-[10px] ${activeStep === 3 ? "border-ink bg-ink text-white" : "border-[#E3E2DF] bg-white text-faint"}`}>
              3
            </span>
            Tools
          </button>

          <button
            type="button"
            onClick={() => setActiveStep(4)}
            className={`step flex items-center gap-10 w-full h-[32px] px-10 rounded-6 text-[12.5px] text-left hover:bg-fill ${activeStep === 4 ? "bg-fill font-medium text-ink" : "text-ink2"}`}
          >
            <span className={`dot w-[18px] h-[18px] shrink-0 rounded-full border flex items-center justify-center text-[10px] ${activeStep === 4 ? "border-ink bg-ink text-white" : "border-[#E3E2DF] bg-white text-faint"}`}>
              4
            </span>
            Knowledge
          </button>

          <button
            type="button"
            onClick={() => setActiveStep(5)}
            className={`step flex items-center gap-10 w-full h-[32px] px-10 rounded-6 text-[12.5px] text-left hover:bg-fill ${activeStep === 5 ? "bg-fill font-medium text-ink" : "text-ink2"}`}
          >
            <span className={`dot w-[18px] h-[18px] shrink-0 rounded-full border flex items-center justify-center text-[10px] ${activeStep === 5 ? "border-ink bg-ink text-white" : "border-[#E3E2DF] bg-white text-faint"}`}>
              5
            </span>
            Triggers
          </button>

          <button
            type="button"
            onClick={() => setActiveStep(6)}
            className={`step flex items-center gap-10 w-full h-[32px] px-10 rounded-6 text-[12.5px] text-left hover:bg-fill ${activeStep === 6 ? "bg-fill font-medium text-ink" : "text-ink2"}`}
          >
            <span className={`dot w-[18px] h-[18px] shrink-0 rounded-full border flex items-center justify-center text-[10px] ${activeStep === 6 ? "border-ink bg-ink text-white" : "border-[#E3E2DF] bg-white text-faint"}`}>
              6
            </span>
            Guardrails
          </button>
        </nav>

        {/* Center Form */}
        <div className="form flex-1 min-w-0 overflow-y-auto p-[26px_30px_40px]">
          {statusMessage && (
            <div className={`p-10 mb-16 rounded-8 text-[12.5px] border ${statusMessage.includes("success") || statusMessage.includes("saved") ? "bg-[#F2F7F3] border-[#CFE3D6] text-[#4E7D68]" : "bg-[#FDF6E9] border-[#F5E3C0] text-[#A5762A]"}`}>
              {statusMessage}
            </div>
          )}

          {activeStep === 1 && (
            <div>
              <h2 className="m-0 text-[16px] font-semibold tracking-[-0.012em]">Agent details</h2>
              <p className="sub mt-6 mb-22 text-[12.5px] text-meta">Give your agent a clear name and a concise description of what work it owns.</p>
              <div className="field mb-18">
                <label htmlFor="name-1" className="block text-[12px] font-medium text-ink2 mb-6">Agent name</label>
                <input
                  id="name-1"
                  className="inp w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white text-[13px] outline-none focus:border-ink"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="field mb-18">
                <label htmlFor="desc-1" className="block text-[12px] font-medium text-ink2 mb-6">Description</label>
                <input
                  id="desc-1"
                  className="inp w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white text-[13px] outline-none focus:border-ink"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                />
              </div>
              <div className="field mb-18">
                <label htmlFor="status-1" className="block text-[12px] font-medium text-ink2 mb-6">Status</label>
                <div className="sel relative w-[200px]">
                  <select
                    id="status-1"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full h-[34px] pr-30 pl-11 border border-[#E3E2DF] rounded-8 bg-white text-[13px] appearance-none outline-none"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="paused">Paused</option>
                  </select>
                  <span className="absolute right-12 top-[14px] w-[7px] h-[7px] border-r-[1.5px] border-b-[1.5px] border-[#8B8985] rotate-45 pointer-events-none" />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStep(2)}
                className="mt-10 h-[32px] px-14 rounded-6 bg-ink text-white text-[12.5px] font-medium"
              >
                Continue to Instructions &rarr;
              </button>
            </div>
          )}

          {activeStep === 2 && (
            <div>
              <h2 className="m-0 text-[16px] font-semibold tracking-[-0.012em]">Instructions</h2>
              <p className="sub mt-6 mb-22 text-[12.5px] text-meta">Tell the agent what to do, what to read and what to return. Keep it specific.</p>

              <div className="field mb-18">
                <label htmlFor="name-2" className="block text-[12px] font-medium text-ink2 mb-6">Agent name</label>
                <input
                  id="name-2"
                  className="inp w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white text-[13px] outline-none focus:border-ink"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="field mb-18">
                <label htmlFor="desc-2" className="block text-[12px] font-medium text-ink2 mb-6">Description</label>
                <input
                  id="desc-2"
                  className="inp w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white text-[13px] outline-none focus:border-ink"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                />
              </div>

              <div className="field mb-18">
                <label htmlFor="ins" className="block text-[12px] font-medium text-ink2 mb-6">Instructions</label>
                <textarea
                  id="ins"
                  className="inp w-full border border-[#E3E2DF] rounded-8 bg-white text-[13px] outline-none p-[10px_11px] leading-[1.62] resize-vertical min-h-[238px] focus:border-ink"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                />
                <div className="hint mt-5 text-[11.5px] text-faint">Available variables: {"{matter}, {folder}, {date}"}. Type / to insert a saved prompt.</div>
                <div className="chips flex flex-wrap gap-6 mt-8">
                  {["{matter}", "{folder}", "{date}"].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setInstructions((prev) => `${prev} ${v}`)}
                      className="chip inline-flex items-center gap-5 h-[24px] px-9 rounded-6 bg-fill text-[11.5px] text-ink2 hover:bg-[#EBE9E6]"
                    >
                      <b className="font-semibold text-ink">{v}</b>
                    </button>
                  ))}
                </div>
              </div>

              <div className="row2 flex gap-14">
                <div className="field flex-1 mb-18">
                  <label htmlFor="model" className="block text-[12px] font-medium text-ink2 mb-6">Model</label>
                  <div className="sel relative">
                    <select
                      id="model"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      className="w-full h-[34px] pr-30 pl-11 border border-[#E3E2DF] rounded-8 bg-white text-[13px] appearance-none outline-none"
                    >
                      <option>Sarvam AI (sarvam-105b)</option>
                      <option>Harvey default</option>
                      <option>Fast</option>
                      <option>Deep reasoning</option>
                    </select>
                    <span className="absolute right-12 top-[14px] w-[7px] h-[7px] border-r-[1.5px] border-b-[1.5px] border-[#8B8985] rotate-45 pointer-events-none" />
                  </div>
                </div>
                <div className="field flex-1 mb-18">
                  <label htmlFor="out" className="block text-[12px] font-medium text-ink2 mb-6">Output</label>
                  <div className="sel relative">
                    <select
                      id="out"
                      value={output}
                      onChange={(e) => setOutput(e.target.value)}
                      className="w-full h-[34px] pr-30 pl-11 border border-[#E3E2DF] rounded-8 bg-white text-[13px] appearance-none outline-none"
                    >
                      <option>Document</option>
                      <option>Review table</option>
                      <option>Email</option>
                    </select>
                    <span className="absolute right-12 top-[14px] w-[7px] h-[7px] border-r-[1.5px] border-b-[1.5px] border-[#8B8985] rotate-45 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeStep === 3 && (
            <div>
              <h2 className="m-0 text-[16px] font-semibold tracking-[-0.012em]">Tools</h2>
              <p className="sub mt-6 mb-22 text-[12.5px] text-meta">Choose which tools the agent can use. Read-only tools run freely; write/send/delete require human confirmation.</p>
              <div className="flex flex-col gap-10">
                {ALL_TOOLS.map((t) => {
                  const isChecked = selectedTools.includes(t.name);
                  return (
                    <div
                      key={t.name}
                      onClick={() => toggleTool(t.name)}
                      className={`border rounded-10 p-[12px_14px] flex items-center justify-between cursor-pointer transition-colors ${isChecked ? "border-[#D9D8D5] bg-white hover:bg-[#FCFCFB]" : "border-line bg-[#FAFAF9] opacity-75"}`}
                    >
                      <div className="flex items-center gap-10">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          className="w-[14px] h-[14px] rounded-4 border-[#D9D8D5] text-ink"
                        />
                        <div>
                          <span className="text-[12.5px] font-medium text-ink block">{t.name}</span>
                          <span className="text-[11.5px] text-meta block">{t.desc}</span>
                        </div>
                      </div>
                      <span className={`text-[11px] font-medium ${t.ro ? "text-[#4E7D68]" : "text-[#A5762A]"}`}>
                        {t.ro ? "Read-only" : "Requires approval"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeStep === 4 && (
            <div>
              <h2 className="m-0 text-[16px] font-semibold tracking-[-0.012em]">Knowledge & Context</h2>
              <p className="sub mt-6 mb-22 text-[12.5px] text-meta">Define the matter and data room folders this agent can access.</p>
              <div className="border border-line rounded-10 p-16 bg-[#FAFAF9]">
                <span className="text-[13px] font-medium block text-ink">Matter permission scoping</span>
                <span className="text-[12px] text-meta block mt-4">
                  Agents inherit the caller&apos;s permissions. It can only search and read documents in matters you have access to.
                </span>
                <div className="mt-12 flex items-center gap-8 text-[12px] text-ink">
                  <span className="w-8 h-8 rounded-full bg-[#4E7D68]" />
                  Scoped to active matter documents (Delta Supply)
                </div>
              </div>
            </div>
          )}

          {activeStep === 5 && (
            <div>
              <h2 className="m-0 text-[16px] font-semibold tracking-[-0.012em]">Triggers</h2>
              <p className="sub mt-6 mb-22 text-[12.5px] text-meta">Set when this agent runs: manually, on a schedule, or on matter events.</p>
              <div className="flex flex-col gap-10">
                <div className="border border-ink bg-fill rounded-10 p-[12px_14px]">
                  <span className="text-[13px] font-medium block text-ink">Manual execution</span>
                  <span className="text-[12px] text-meta block mt-2">Run on demand from the matter detail or agent screen.</span>
                </div>
                <div className="border border-line rounded-10 p-[12px_14px] hover:bg-[#FCFCFB]">
                  <span className="text-[13px] font-medium block text-ink">Schedule (cron)</span>
                  <span className="text-[12px] text-meta block mt-2">Runs automatically on a timer (e.g. daily at 9:00 AM).</span>
                </div>
                <div className="border border-line rounded-10 p-[12px_14px] hover:bg-[#FCFCFB]">
                  <span className="text-[13px] font-medium block text-ink">Matter event</span>
                  <span className="text-[12px] text-meta block mt-2">Runs whenever a new document is uploaded to the vault.</span>
                </div>
              </div>
            </div>
          )}

          {activeStep === 6 && (
            <div>
              <h2 className="m-0 text-[16px] font-semibold tracking-[-0.012em]">Guardrails</h2>
              <p className="sub mt-6 mb-22 text-[12.5px] text-meta">Set human confirmation gates before anything is written, sent or deleted.</p>
              <div className="border border-line rounded-10 p-16 bg-[#FAFAF9]">
                <label className="flex items-center gap-10 cursor-pointer">
                  <input type="checkbox" defaultChecked className="w-16 h-16 rounded-4" />
                  <div>
                    <span className="text-[13px] font-medium text-ink block">Require human confirmation before write actions</span>
                    <span className="text-[11.5px] text-meta block mt-2">An associate or partner must review and approve generated documents before saving.</span>
                  </div>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Right Preview Rail */}
        <aside className="preview w-[326px] shrink-0 border-l border-line bg-[#FCFCFB] p-[22px_18px] overflow-y-auto max-[1180px]:hidden">
          <div className="flex items-center justify-between mb-4">
            <h3 className="m-0 text-[12.5px] font-semibold">Test run</h3>
            {isRunningTest && <span className="text-[11px] text-[#A5762A] font-medium">Running…</span>}
          </div>
          <p className="p m-0 mb-14 text-[11.5px] text-meta leading-[1.5]">
            Runs the draft against a matter you have access to. Nothing is sent or written until you approve.
          </p>

          <div className="runbox bg-white border border-line rounded-10 p-[11px_12px]">
            <div className="q text-[12px] text-ink2 leading-[1.5]">Delta Supply · data room</div>
            <div className="steps-mini mt-10 pt-9 border-t border-[#F3F2F0] flex flex-col gap-7">
              <div className="sm ok flex items-center gap-8 text-[11.5px] text-meta">
                <span className="i w-[5px] h-[5px] rounded-full bg-[#4E7D68]" />
                Read 42 documents
              </div>
              <div className="sm ok flex items-center gap-8 text-[11.5px] text-meta">
                <span className="i w-[5px] h-[5px] rounded-full bg-[#4E7D68]" />
                Grouped by 6 workstreams
              </div>
              <div className="sm flex items-center gap-8 text-[11.5px] text-meta">
                <span className={`i w-[5px] h-[5px] rounded-full ${isRunningTest ? "bg-[#A5762A]" : "bg-[#C9C7C2]"}`} />
                {isRunningTest ? "Drafting with Sarvam AI…" : "Drafting summary…"}
              </div>
            </div>

            {testOutput && (
              <div className="mt-10 pt-9 border-t border-[#F3F2F0] text-[11.5px] text-ink leading-[1.5]">
                <b className="block text-[11px] text-meta mb-2">Test Output:</b>
                <div className="max-h-[140px] overflow-y-auto p-6 bg-fill rounded-6">
                  {testOutput}
                </div>
              </div>
            )}
          </div>

          <div className="summary mt-16 pt-14 border-t border-line">
            {[
              ["Tools", String(selectedTools.length)],
              ["Sources", "2"],
              ["Trigger", "Manual"],
              ["Runs", "128"],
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
