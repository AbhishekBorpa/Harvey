"use client";

import * as React from "react";
import Link from "next/link";

const steps = [
  { num: "1", title: "Select the agreements", dur: "1–2 min", body: "Harvey reads the document set and identifies each credit agreement, ignoring exhibits and schedules unless they change a term." },
  { num: "2", title: "Extract key terms", dur: "2–3 min", body: "Pulls facility amount, pricing, maturity, covenants, guarantors and governing law from each agreement." },
  { num: "3", title: "Check consistency", dur: "1 min", body: "Compares terms across the set and flags anything that differs from the precedent in your playbook." },
  { num: "4", title: "Build the review table", dur: "1 min", body: "Returns a table with one row per agreement, one column per term, and a citation for every cell." },
];

const rows = [
  ["Delta Supply", "£120m", "12 Aug 2029", "SONIA + 225bp", "England & Wales"],
  ["Greenfield", "£85m", "30 Jun 2028", "SONIA + 250bp", "England & Wales"],
  ["Northwind", "€140m", "14 Mar 2030", "EURIBOR + 210bp", "Ireland"],
  ["Casablanca", "£60m", "02 Feb 2027", "SONIA + 300bp", "England & Wales"],
];

export default function WorkflowDetailPage({ params }: { params: Promise<{ workflowId: string }> }) {
  const resolved = React.use(params);
  const workflowId = resolved.workflowId;
  const [workflowName, setWorkflowName] = React.useState("Workflow");
  const [runState, setRunState] = React.useState<string | null>(null);
  const [pendingRunId, setPendingRunId] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch(`/api/workflows/${workflowId}`, { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok && data.workflow?.name) setWorkflowName(data.workflow.name);
      })
      .catch(() => {});
  }, [workflowId]);

  const runWorkflow = async () => {
    setRunState("Submitting…");
    setPendingRunId(null);
    const response = await fetch(`/api/workflows/${workflowId}/runs`, {
      method: "POST",
      credentials: "include",
      headers: { "Idempotency-Key": crypto.randomUUID() },
    });
    const data = await response.json();
    if (response.status === 202) {
      setPendingRunId(data.run?.id ?? null);
      setRunState("Awaiting approval");
    } else if (response.ok) {
      setRunState("Run started");
    } else {
      setRunState(data.error?.message ?? "Run failed");
    }
  };

  const approveRun = async () => {
    if (!pendingRunId) return;
    setRunState("Approving…");
    const response = await fetch(`/api/workflows/runs/${pendingRunId}/approve`, {
      method: "POST",
      credentials: "include",
    });
    const data = await response.json();
    setRunState(response.ok ? "Approved and queued" : data.error?.message ?? "Approval failed");
  };
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[22px_40px_44px_32px]">
      <div style={{ display: "flex", alignItems: "center" }}>
        <div className="crumb flex items-center gap-7 text-[12.5px] text-faint">
          <Link href="/workflows">Workflows</Link><span>/</span><b className="text-ink font-medium">{workflowName}</b>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <button className="btn ghost flex items-center gap-6 h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border" onClick={() => {}}>
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11.6 2.6 13.4 4.4 6.6 11.2l-2.4.6.6-2.4z" /></svg>
            Customise
          </button>
          <button className="btn dark flex items-center gap-6 h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap bg-ink text-white hover:bg-hover-dark" onClick={runWorkflow}>
            <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4.6 2.6 13 8l-8.4 5.4z" /></svg>
            Run workflow
          </button>
          <button className="ibtn w-[30px] h-[30px] rounded-6 flex items-center justify-center text-ink2 hover:bg-fill" aria-label="More">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18.5" cy="12" r="1.6" /></svg>
          </button>
        </div>
      </div>

      <div className="hd flex gap-14 items-flex-start mt-20">
        <span className="tile w-[44px] h-[44px] shrink-0 rounded-12 bg-fill flex items-center justify-center text-ink">
          <svg width="21" height="21" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3"><rect x="2" y="2.6" width="12" height="10.8" rx="1.6" /><path d="M2 6.4h12M6.4 6.4v7" /></svg>
        </span>
        <div>
          <h1 className="m-0 text-[22px] font-semibold tracking-[-0.018em]">{workflowName}</h1>
          <p className="mt-6 text-[13px] text-meta max-w-[620px] leading-[1.5]">Upload credit agreements, and Harvey will generate a table containing key terms from each document with a citation for every cell.</p>
          <div className="tags flex items-center gap-7 mt-10 flex-wrap">
            {["Review", "4 steps", "~5 min", "Transactional", "1,284 runs this month"].map((tag) => (
              <span key={tag} className="tag inline-flex items-center gap-5 h-[20px] px-7 rounded-5 bg-fill font-sans text-[11px] text-ink2">{tag}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="cols flex gap-24 mt-26 items-flex-start">
        <div className="left flex-1 min-w-0">
          <div className="sechead flex items-baseline gap-10 mb-12">
            <h2 className="m-0 text-[12.5px] font-semibold">How it runs</h2><span className="c text-[11.5px] text-faint">4 steps</span>
          </div>
          {steps.map((s) => (
            <div key={s.num} className="stepcard flex gap-13 border border-line rounded-10 p-[14px_16px] mb-10">
              <span className="num w-[22px] h-[22px] shrink-0 rounded-full bg-fill text-ink2 text-[11px] font-semibold flex items-center justify-center">{s.num}</span>
              <div className="sb min-w-0">
                <div className="st flex align-items-baseline gap-10">
                  <h3 className="m-0 text-[12.5px] font-semibold">{s.title}</h3><span className="dur ml-auto text-[11px] text-faint whitespace-nowrap">{s.dur}</span>
                </div>
                <p className="mt-5 text-[12px] leading-[1.5] text-meta">{s.body}</p>
              </div>
            </div>
          ))}

          <div className="sechead flex items-baseline gap-10 mt-22 mb-12">
            <h2 className="m-0 text-[12.5px] font-semibold">What you get</h2><span className="c text-[11.5px] text-faint">Review table</span>
          </div>
          <div className="preview border border-line rounded-10 overflow-hidden mt-6">
            <div className="ptop flex items-center gap-8 h-[38px] px-13 bg-card border-b border-line text-[11.5px] text-faint">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="2.6" width="12" height="10.8" rx="1.6" /><path d="M2 6.4h12M6.4 6.4v7" /></svg>
              Credit agreements — key terms
              <span className="rt ml-auto flex items-center gap-8"><span>4 agreements</span><span>·</span><span>6 columns</span></span>
            </div>
            <table className="tbl w-full border-collapse text-[11.5px]">
              <thead><tr>
                <th className="text-left font-medium text-faint p-[8px_12px] border-b border-[#F4F3F1] whitespace-nowrap">Agreement</th>
                <th className="text-left font-medium text-faint p-[8px_12px] border-b border-[#F4F3F1] whitespace-nowrap">Facility</th>
                <th className="text-left font-medium text-faint p-[8px_12px] border-b border-[#F4F3F1] whitespace-nowrap">Maturity</th>
                <th className="text-left font-medium text-faint p-[8px_12px] border-b border-[#F4F3F1] whitespace-nowrap">Pricing</th>
                <th className="text-left font-medium text-faint p-[8px_12px] border-b border-[#F4F3F1] whitespace-nowrap">Governing law</th>
              </tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row[0]}>{row.map((cell, i) => (
                    <td key={i} className={`p-[8px_12px] border-b border-[#F7F6F4] text-ink2 whitespace-nowrap ${i === 0 ? "text-ink font-medium" : ""}`}>{cell}</td>
                  ))}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="right w-[296px] shrink-0">
          <div className="run border border-line rounded-10 p-16 mb-14">
            <h2 className="m-0 mb-4 text-[12.5px] font-semibold">Run this workflow</h2>
            <p className="sub m-0 mb-13 text-[11.5px] text-meta leading-[1.5]">Pick a matter and add the agreements to review.</p>
            <p className="lbl m-0 mb-6 text-[11px] font-medium text-ink2">Matter</p>
            <div className="sel relative mb-12">
              <select className="w-full h-[32px] pr-28 pl-10 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[12.5px] outline-none text-ink appearance-none">
                <option>Delta Supply</option><option>Statements (A&W)</option><option>Supply Agreements</option>
              </select>
              <span className="absolute right-11 top-[13px] w-[6px] h-[6px] border-r-[1.5px] border-b-[1.5px] border-[#8B8985] rotate-45" />
            </div>
            <p className="lbl m-0 mb-6 text-[11px] font-medium text-ink2">Documents</p>
            <div className="drop border-1 border-dashed border-[#E3E2DF] rounded-8 p-14 text-center text-meta text-[11.5px] mb-14">
              <b className="block text-ink2 font-medium text-[12px] mb-2">Add agreements</b>Drag files here or browse
            </div>
            <button onClick={runWorkflow} className="runbtn w-full h-[34px] rounded-8 bg-ink text-white font-sans text-[12.5px] font-medium flex items-center justify-center gap-7 hover:bg-hover-dark">
              <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4.6 2.6 13 8l-8.4 5.4z" /></svg>
              Run workflow
            </button>
            {runState && <p className="mt-9 text-[11px] text-meta text-center">{runState}</p>}
            {pendingRunId && (
              <button onClick={approveRun} className="mt-8 w-full h-[32px] rounded-8 border border-line bg-white font-sans text-[12px] text-ink hover:bg-fill">
                Approve pending run
              </button>
            )}
            <p className="rnote mt-9 text-[11px] text-faint text-center">You review the table before anything is saved.</p>
          </div>

          <div className="card border border-line rounded-10 p-[15px_16px]">
            <h2 className="m-0 mb-10 text-[12.5px] font-semibold">Details</h2>
            {[["Output", "Review table"], ["Model", "Harvey default"], ["Created by", "Harvey"], ["Last run", "18 min ago"]].map(([label, value]) => (
              <div key={label} className="kv flex justify-between gap-12 text-[12px] text-meta py-6 border-t border-divider-kv">
                <span>{label}</span><b className="font-medium text-ink text-right">{value}</b>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
