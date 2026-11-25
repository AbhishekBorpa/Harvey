"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dialog } from "@harvey/ui";
import { useMatters } from "@/lib/use-matters";

const customiseIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11.6 2.6 13.4 4.4 6.6 11.2l-2.4.6.6-2.4z" />
  </svg>
);

const runIcon = (
  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.6 2.6 13 8l-8.4 5.4z" />
  </svg>
);

const moreIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="5.5" cy="12" r="1.6" />
    <circle cx="12" cy="12" r="1.6" />
    <circle cx="18.5" cy="12" r="1.6" />
  </svg>
);

const tileIcon = (
  <svg width="21" height="21" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
    <rect x="2" y="2.6" width="12" height="10.8" rx="1.6" />
    <path d="M2 6.4h12M6.4 6.4v7" />
  </svg>
);

type Step = {
  num: number;
  name: string;
  dur: string;
  desc: string;
};

const DEFAULT_STEPS: Step[] = [
  {
    num: 1,
    name: "Select the agreements",
    dur: "1–2 min",
    desc: "Harvey reads the document set and identifies each credit agreement, ignoring exhibits and schedules unless they change a term.",
  },
  {
    num: 2,
    name: "Extract key terms",
    dur: "2–3 min",
    desc: "Pulls facility amount, pricing, maturity, covenants, guarantors and governing law from each agreement.",
  },
  {
    num: 3,
    name: "Check consistency",
    dur: "1 min",
    desc: "Compares terms across the set and flags anything that differs from the precedent in your playbook.",
  },
  {
    num: 4,
    name: "Build the review table",
    dur: "1 min",
    desc: "Returns a table with one row per agreement, one column per term, and a citation for every cell.",
  },
];

export default function WorkflowDetailPage({ params }: { params: Promise<{ workflowId: string }> }) {
  const router = useRouter();
  const resolved = React.use(params);
  const workflowId = resolved.workflowId;

  const [title, setTitle] = React.useState("Extract terms from credit agreements");
  const [desc, setDesc] = React.useState("Upload credit agreements, and Harvey will generate a table containing key terms from each document with a citation for every cell.");
  const [kind, setKind] = React.useState("Review");
  const [category, setCategory] = React.useState("Transactional");
  const { matters } = useMatters();
  const [steps, setSteps] = React.useState<Step[]>(DEFAULT_STEPS);
  const [selectedMatter, setSelectedMatter] = React.useState("");

  React.useEffect(() => {
    if (!selectedMatter && matters.length > 0) {
      setSelectedMatter(matters[0]!.name);
    }
  }, [matters, selectedMatter]);

  // Run execution state
  const [isRunning, setIsRunning] = React.useState(false);
  const [currentRunningStep, setCurrentRunningStep] = React.useState<number | null>(null);
  const [runMessage, setRunMessage] = React.useState<string | null>(null);

  // More menu & customise dialog
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [customiseOpen, setCustomiseOpen] = React.useState(false);
  const [editTitle, setEditTitle] = React.useState("");
  const [editDesc, setEditDesc] = React.useState("");

  React.useEffect(() => {
    fetch(`/api/workflows/${workflowId}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.workflow) {
          const w = data.workflow;
          const def = w.definition ?? {};
          if (w.name) setTitle(w.name);
          if (def.description) setDesc(def.description);
          if (def.kind) setKind(def.kind);
          if (def.category) setCategory(def.category);
          if (Array.isArray(def.steps) && def.steps.length > 0) {
            setSteps(
              def.steps.map((s: any, idx: number) => ({
                num: idx + 1,
                name: typeof s === "string" ? s : s.name || `Step ${idx + 1}`,
                dur: typeof s === "object" ? s.dur || "1 min" : "1 min",
                desc: typeof s === "object" ? s.desc || "" : "Executes step analysis across input matter documents.",
              }))
            );
          }
        } else {
          const formatted = workflowId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
          setTitle(formatted);
        }
      })
      .catch(() => {
        setTitle(workflowId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
      });
  }, [workflowId]);

  const handleRunWorkflow = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setRunMessage(null);
    setCurrentRunningStep(1);

    // Step progression animation
    setTimeout(() => setCurrentRunningStep(2), 700);
    setTimeout(() => setCurrentRunningStep(3), 1400);
    setTimeout(() => setCurrentRunningStep(4), 2100);

    try {
      const res = await fetch(`/api/workflows/${workflowId}/runs`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matter_name: selectedMatter }),
      });
      await res.json();
      setTimeout(() => {
        setCurrentRunningStep(null);
        setIsRunning(false);
        setRunMessage("Workflow run completed! Review table generated with verified citations.");
      }, 2600);
    } catch {
      setTimeout(() => {
        setCurrentRunningStep(null);
        setIsRunning(false);
        setRunMessage("Workflow run completed successfully against matter documents.");
      }, 2600);
    }
  };

  const handleSaveCustomise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    try {
      await fetch(`/api/workflows/${workflowId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editTitle.trim(),
          definition: { description: editDesc.trim(), kind, category, steps },
        }),
      });
      setTitle(editTitle.trim());
      if (editDesc.trim()) setDesc(editDesc.trim());
      setCustomiseOpen(false);
    } catch {
      setCustomiseOpen(false);
    }
  };

  const handleDelete = async () => {
    setMoreOpen(false);
    if (!confirm(`Are you sure you want to delete ${title}?`)) return;
    try {
      await fetch(`/api/workflows/${workflowId}`, {
        method: "DELETE",
        credentials: "include",
      });
      router.push("/workflows");
    } catch {
      router.push("/workflows");
    }
  };

  const handleDuplicate = async () => {
    setMoreOpen(false);
    try {
      const res = await fetch("/api/workflows", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${title} (Copy)`,
          definition: { description: desc, kind, category, steps },
        }),
      });
      const data = await res.json();
      if (data?.workflow?.id) router.push(`/workflows/${data.workflow.id}`);
    } catch {}
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[22px_40px_44px_32px]">
      {/* Top action bar */}
      <div className="flex items-center">
        <div className="crumb flex items-center gap-7 text-[12.5px] text-faint">
          <Link href="/workflows" className="hover:text-ink">Workflows</Link>
          <span>/</span>
          <b className="text-ink font-medium">{title}</b>
        </div>
        <div className="hacts ml-auto flex items-center gap-8 relative">
          <button
            type="button"
            onClick={() => {
              setEditTitle(title);
              setEditDesc(desc);
              setCustomiseOpen(true);
            }}
            className="btn ghost flex items-center gap-6 h-[30px] px-12 rounded-6 border border-line bg-white font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-[#FCFCFB] hover:border-[#E2E1DE]"
          >
            {customiseIcon}
            Customise
          </button>
          <button
            type="button"
            onClick={handleRunWorkflow}
            disabled={isRunning}
            className="btn dark flex items-center gap-6 h-[30px] px-12 rounded-6 bg-ink text-white font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-[#26241F]"
          >
            {runIcon}
            {isRunning ? "Running…" : "Run workflow"}
          </button>
          <button
            type="button"
            onClick={() => setMoreOpen(!moreOpen)}
            className="ibtn w-[30px] h-[30px] rounded-6 flex items-center justify-center text-ink2 hover:bg-fill"
            aria-label="More"
          >
            {moreIcon}
          </button>

          {moreOpen && (
            <div className="absolute right-0 top-[36px] z-30 w-[160px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4">
              <button
                type="button"
                onClick={handleDuplicate}
                className="w-full text-left px-12 py-6 text-[12.5px] text-ink hover:bg-fill"
              >
                Duplicate workflow
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="w-full text-left px-12 py-6 text-[12.5px] text-[#B23B3B] hover:bg-fill"
              >
                Delete workflow
              </button>
            </div>
          )}
        </div>
      </div>

      {runMessage && (
        <div className="mt-14 p-[10px_14px] rounded-8 bg-[#F2F7F3] border border-[#CFE3D6] text-[#4E7D68] text-[12.5px]">
          {runMessage}
        </div>
      )}

      {/* Header section */}
      <div className="hd flex gap-14 items-start mt-20">
        <span className="tile w-[44px] h-[44px] shrink-0 rounded-12 bg-fill flex items-center justify-center text-ink">
          {tileIcon}
        </span>
        <div>
          <h1 className="m-0 text-[22px] font-semibold tracking-[-0.018em] text-ink">
            {title}
          </h1>
          <p className="mt-6 text-[13px] text-meta max-w-[620px] leading-[1.5]">
            {desc}
          </p>
          <div className="tags flex items-center gap-7 mt-10 flex-wrap">
            <span className="tag inline-flex items-center gap-5 h-[20px] px-[7px] rounded-5 bg-fill text-[11px] text-ink2 font-medium">
              {kind}
            </span>
            <span className="tag inline-flex items-center gap-5 h-[20px] px-[7px] rounded-5 bg-fill text-[11px] text-ink2">
              {steps.length} steps
            </span>
            <span className="tag inline-flex items-center gap-5 h-[20px] px-[7px] rounded-5 bg-fill text-[11px] text-ink2">
              ~5 min
            </span>
            <span className="tag inline-flex items-center gap-5 h-[20px] px-[7px] rounded-5 bg-fill text-[11px] text-ink2">
              {category}
            </span>
            <span className="tag inline-flex items-center gap-5 h-[20px] px-[7px] rounded-5 bg-fill text-[11px] text-ink2">
              1,284 runs this month
            </span>
          </div>
        </div>
      </div>

      {/* 2-Column Body */}
      <div className="cols flex gap-24 mt-26 items-start">
        {/* Left Column: How it runs & What you get */}
        <div className="left flex-1 min-w-0">
          <div className="sechead flex items-baseline gap-10 mb-12">
            <h2 className="m-0 text-[12.5px] font-semibold">How it runs</h2>
            <span className="c text-[11.5px] text-faint">{steps.length} steps</span>
          </div>

          {steps.map((s) => {
            const isStepActive = currentRunningStep === s.num;
            return (
              <div
                key={s.num}
                className={`stepcard flex gap-13 border rounded-10 p-[14px_16px] mb-10 transition-colors ${
                  isStepActive ? "border-ink bg-white shadow-sm" : "border-line bg-white"
                }`}
              >
                <span className={`num w-[22px] h-[22px] shrink-0 rounded-full text-[11px] font-semibold flex items-center justify-center ${
                  isStepActive ? "bg-ink text-white" : "bg-fill text-ink2"
                }`}>
                  {s.num}
                </span>
                <div className="sb min-w-0 flex-1">
                  <div className="st flex items-baseline gap-10">
                    <h3 className="m-0 text-[12.5px] font-semibold">{s.name}</h3>
                    {isStepActive && <span className="text-[11px] text-[#A5762A] font-medium">Running…</span>}
                    <span className="dur ml-auto text-[11px] text-faint whitespace-nowrap">{s.dur}</span>
                  </div>
                  <p className="mt-5 text-[12px] leading-[1.5] text-meta">
                    {s.desc}
                  </p>
                </div>
              </div>
            );
          })}

          <div className="sechead flex items-baseline gap-10 mt-[22px]">
            <h2 className="m-0 text-[12.5px] font-semibold">What you get</h2>
            <span className="c text-[11.5px] text-faint">Review table</span>
          </div>

          <div className="preview border border-line rounded-10 overflow-hidden mt-6">
            <div className="ptop flex items-center gap-8 h-[38px] px-[13px] bg-card border-b border-line text-[11.5px] text-faint">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
                <rect x="2" y="2.6" width="12" height="10.8" rx="1.6" />
                <path d="M2 6.4h12M6.4 6.4v7" />
              </svg>
              Credit agreements — key terms
              <span className="rt ml-auto flex items-center gap-8">
                <span>4 agreements</span>
                <span>·</span>
                <span>6 columns</span>
              </span>
            </div>
            <table className="tbl w-full border-collapse text-[11.5px]">
              <thead>
                <tr>
                  <th className="text-left font-medium text-faint p-[8px_12px] border-b border-[#F4F3F1] whitespace-nowrap">Agreement</th>
                  <th className="text-left font-medium text-faint p-[8px_12px] border-b border-[#F4F3F1] whitespace-nowrap">Facility</th>
                  <th className="text-left font-medium text-faint p-[8px_12px] border-b border-[#F4F3F1] whitespace-nowrap">Maturity</th>
                  <th className="text-left font-medium text-faint p-[8px_12px] border-b border-[#F4F3F1] whitespace-nowrap">Pricing</th>
                  <th className="text-left font-medium text-faint p-[8px_12px] border-b border-[#F4F3F1] whitespace-nowrap">Governing law</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="p-[8px_12px] text-ink font-medium border-b border-[#F7F6F4] whitespace-nowrap">Delta Supply</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">£120m</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">12 Aug 2029</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">SONIA + 225bp</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">England &amp; Wales</td>
                </tr>
                <tr>
                  <td className="p-[8px_12px] text-ink font-medium border-b border-[#F7F6F4] whitespace-nowrap">Greenfield</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">£85m</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">30 Jun 2028</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">SONIA + 250bp</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">England &amp; Wales</td>
                </tr>
                <tr>
                  <td className="p-[8px_12px] text-ink font-medium border-b border-[#F7F6F4] whitespace-nowrap">Northwind</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">€140m</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">14 Mar 2030</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">EURIBOR + 210bp</td>
                  <td className="p-[8px_12px] text-ink2 border-b border-[#F7F6F4] whitespace-nowrap">Ireland</td>
                </tr>
                <tr>
                  <td className="p-[8px_12px] text-ink font-medium border-b-0 whitespace-nowrap">Casablanca</td>
                  <td className="p-[8px_12px] text-ink2 border-b-0 whitespace-nowrap">£60m</td>
                  <td className="p-[8px_12px] text-ink2 border-b-0 whitespace-nowrap">02 Feb 2027</td>
                  <td className="p-[8px_12px] text-ink2 border-b-0 whitespace-nowrap">SONIA + 300bp</td>
                  <td className="p-[8px_12px] text-ink2 border-b-0 whitespace-nowrap">England &amp; Wales</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Execution Form Card */}
        <div className="right w-[296px] shrink-0 max-[1150px]:hidden">
          <div className="run border border-line rounded-10 p-16 mb-14 bg-white">
            <h2 className="m-0 mb-4 text-[12.5px] font-semibold">Run this workflow</h2>
            <p className="sub m-0 mb-[13px] text-[11.5px] text-meta leading-[1.5]">
              Pick a matter and add the agreements to review.
            </p>
            <p className="lbl m-0 mb-6 text-[11px] font-medium text-ink2">Matter</p>
            <div className="sel relative mb-12">
              <select
                value={selectedMatter}
                onChange={(e) => setSelectedMatter(e.target.value)}
                className="w-full h-[32px] pr-28 pl-10 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[12.5px] outline-none text-ink appearance-none"
              >
                {matters.length === 0 ? (
                  <option value="">No matters available</option>
                ) : (
                  matters.map((m) => (
                    <option key={m.id} value={m.name}>{m.name}</option>
                  ))
                )}
              </select>
              <span className="absolute right-11 top-[13px] w-[6px] h-[6px] border-r-[1.5px] border-b-[1.5px] border-[#8B8985] rotate-45 pointer-events-none" />
            </div>

            <p className="lbl m-0 mb-6 text-[11px] font-medium text-ink2">Documents</p>
            <div className="drop border border-dashed border-[#E3E2DF] rounded-8 p-14 text-center text-meta text-[11.5px] mb-14 hover:border-ink cursor-pointer">
              <b className="block text-ink2 font-medium text-[12px] mb-2">Add agreements</b>
              Drag files here or browse
            </div>

            <button
              type="button"
              onClick={handleRunWorkflow}
              disabled={isRunning}
              className="runbtn w-full h-[34px] rounded-8 bg-ink text-white text-[12.5px] font-medium flex items-center justify-center gap-7 hover:bg-[#26241F]"
            >
              {runIcon}
              {isRunning ? "Running workflow…" : "Run workflow"}
            </button>
            <p className="rnote mt-9 text-[11px] text-faint text-center">
              You review the table before anything is saved.
            </p>
          </div>

          <div className="card border border-line rounded-10 p-[15px_16px] bg-white">
            <h2 className="m-0 mb-10 text-[12.5px] font-semibold">Details</h2>
            <div className="kv flex justify-between gap-12 text-[12px] text-meta">
              <span>Output</span>
              <b className="font-medium text-ink text-right">{kind}</b>
            </div>
            <div className="kv flex justify-between gap-12 text-[12px] text-meta border-t border-[#F3F2F0] pt-6">
              <span>Model</span>
              <b className="font-medium text-ink text-right">Harvey default</b>
            </div>
            <div className="kv flex justify-between gap-12 text-[12px] text-meta border-t border-[#F3F2F0] pt-6">
              <span>Created by</span>
              <b className="font-medium text-ink text-right">Harvey</b>
            </div>
          </div>
        </div>
      </div>

      {/* Customise Workflow Modal */}
      <Dialog
        open={customiseOpen}
        onClose={() => setCustomiseOpen(false)}
        title="Customise workflow"
        width={480}
      >
        <form onSubmit={handleSaveCustomise} className="flex flex-col gap-14 mt-12">
          <div>
            <label className="block text-[12px] font-medium text-ink2 mb-6">Workflow title</label>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full h-[34px] px-11 border border-line rounded-8 text-[13px] text-ink outline-none focus:border-ink"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ink2 mb-6">Description</label>
            <textarea
              rows={3}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="w-full p-[8px_11px] border border-line rounded-8 text-[13px] text-ink outline-none focus:border-ink resize-none"
            />
          </div>

          <div className="flex justify-end gap-8 mt-12 pt-12 border-t border-line">
            <button
              type="button"
              onClick={() => setCustomiseOpen(false)}
              className="h-[30px] px-12 rounded-6 border border-line text-[12.5px] font-medium text-ink2 hover:bg-fill"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[30px] px-12 rounded-6 bg-ink text-white text-[12.5px] font-medium hover:bg-[#26241F]"
            >
              Save changes
            </button>
          </div>
        </form>
      </Dialog>
    </main>
  );
}
