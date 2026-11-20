"use client";

import * as React from "react";
import { AvatarStack } from "@harvey/ui";

const runRows = [
  { when: "Today, 09:12", status: "ok" as const, dur: "4m 12s", trigger: "Manual", file: "Summary — Delta Supply v4.docx" },
  { when: "Yesterday, 18:40", status: "ok" as const, dur: "3m 58s", trigger: "Schedule", file: "Summary — Delta Supply v3.docx" },
  { when: "Yesterday, 09:12", status: "ok" as const, dur: "4m 31s", trigger: "Schedule", file: "Summary — Delta Supply v3.docx" },
  { when: "12 Nov, 09:12", status: "ok" as const, dur: "5m 02s", trigger: "Schedule", file: "Summary — Delta Supply v2.docx" },
  { when: "11 Nov, 16:22", status: "err" as const, dur: "1m 08s", trigger: "Manual", file: "Data room folder not found" },
];

export default function AgentOverviewPage({ params }: { params: Promise<{ agentId: string }> }) {
  const resolved = React.use(params);
  const agentId = resolved.agentId;
  const [agentName, setAgentName] = React.useState("Agent");
  const [runState, setRunState] = React.useState<string | null>(null);
  const [pendingRunId, setPendingRunId] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch(`/api/agents/${agentId}`, { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok && data.agent?.name) setAgentName(data.agent.name);
      })
      .catch(() => {});
  }, [agentId]);

  const runAgent = async () => {
    setRunState("Submitting…");
    setPendingRunId(null);
    const response = await fetch(`/api/agents/${agentId}/runs`, {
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
    const response = await fetch(`/api/agents/runs/${pendingRunId}/approve`, {
      method: "POST",
      credentials: "include",
    });
    const data = await response.json();
    setRunState(response.ok ? "Approved and queued" : data.error?.message ?? "Approval failed");
  };
  return (
    <div className="work flex h-screen overflow-hidden">
      <div className="topbar flex-shrink-0 h-[56px] flex items-center gap-10 px-[24px]_0_[20px] border-b border-line">
        <button className="back w-[26px] h-[26px] rounded-6 flex items-center justify-center text-ink2 hover:bg-fill" aria-label="Back">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 3.4 5.4 8l4.6 4.6" />
          </svg>
        </button>
        <div className="crumb flex items-center gap-7 text-[13px] text-faint">
          <span>Agents</span>
          <span>/</span>
          <b className="font-medium text-[13.5px] tracking-[-0.006em] text-ink">{agentName}</b>
        </div>
        <span className="pill inline-flex items-center gap-5 h-[20px] px-7 rounded-5 bg-[#F2F7F3] border-[#E1EDE5] font-sans text-[11px] font-medium text-[#4E7D68]">
          <span className="i w-[5px] h-[5px] rounded-full bg-[#4E7D68]" />
          Published
        </span>
        <div className="topright ml-auto flex items-center gap-8">
          <button className="btn ghost flex items-center gap-6 h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-[#FCFCFB] hover:border-[#E2E1DE]">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11.6 2.6 13.4 4.4 6.6 11.2l-2.4.6.6-2.4z" />
            </svg>
            Edit
          </button>
          <button onClick={runAgent} className="btn dark flex items-center gap-6 h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap bg-ink text-white hover:bg-[#26241F]">
            <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.6 2.6 13 8l-8.4 5.4z" />
            </svg>
            Run now
          </button>
          <button className="ibtn w-[30px] h-[30px] rounded-6 flex items-center justify-center text-ink2 hover:bg-fill" aria-label="More">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="5.5" cy="12" r="1.6" />
              <circle cx="12" cy="12" r="1.6" />
              <circle cx="18.5" cy="12" r="1.6" />
            </svg>
          </button>
        </div>
      </div>

      <div className="scroll flex-1 min-h-0 overflow-y-auto p-[26px]_[32px]_[44px]">
        <div className="hd flex gap-14 items-flex-start">
          <span className="tile w-[42px] h-[42px] shrink-0 rounded-11 bg-white border border-[#E3E2DF] flex items-center justify-center text-ink">
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
              <path d="M9.2 2.4v3.6h3.6" />
            </svg>
          </span>
          <div>
            <h1 className="m-0 text-[20px] font-semibold tracking-[-0.016em]">{agentName}</h1>
            <p className="mt-5 text-[13px] text-meta max-w-[640px] leading-[1.5]">
              Reads every document in a data room and drafts a diligence summary organised by workstream.
            </p>
            <div className="hdmeta mt-9 flex items-center gap-14 text-[12px] text-faint">
              <span className="flex items-center gap-5">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                  <circle cx="8" cy="5.6" r="2.6" />
                  <path d="M3.2 13.4c0-2.6 2.2-4.4 4.8-4.4s4.8 1.8 4.8 4.4" />
                </svg>
                Michael Turner
              </span>
              <span>Version 3 · edited 2 days ago</span>
              <span>Mergers & Acquisitions</span>
            </div>
          </div>

          {(runState || pendingRunId) && (
            <div className="mt-16 flex items-center justify-between gap-12 rounded-10 border border-line bg-card px-14 py-10">
              <span className="text-[12.5px] text-ink2">{runState}</span>
              {pendingRunId && (
                <button onClick={approveRun} className="h-[30px] rounded-6 border border-line bg-white px-10 text-[12px] font-medium text-ink hover:bg-fill">
                  Approve pending run
                </button>
              )}
            </div>
          )}
        </div>

        <div className="stats grid grid-cols-4 gap-14 mt-24">
          {[
            { k: "Runs", v: "128", d: "12 this week" },
            { k: "Success rate", v: "98%", d: "2 failed runs" },
            { k: "Avg duration", v: "4m 12s", d: "across 42 documents" },
            { k: "Last run", v: "2h ago", d: "manual, by Michael Turner" },
          ].map((s) => (
            <div key={s.k} className="stat border border-line rounded-10 p-[12px_14px]">
              <div className="k text-[11.5px] text-faint">{s.k}</div>
              <div className="v mt-5 text-[19px] font-semibold tracking-[-0.02em]">{s.v}</div>
              <div className="d mt-3 text-[11.5px] text-meta">{s.d}</div>
            </div>
          ))}
        </div>

        <div className="cols flex gap-22 mt-24 items-flex-start">
          <div className="left flex-1 min-w-0">
            <div className="card border border-line rounded-10 p-[16px_17px] mb-16">
              <h2 className="m-0 mb-12 text-[12.5px] font-semibold tracking-[-0.006em] flex justify-between items-baseline">
                Recent runs
                <a href="#" className="link text-[12px] font-normal text-meta hover:text-ink">View all</a>
              </h2>
              {runRows.map((r) => (
                <div
                  key={r.when}
                  className="runrow grid grid-cols-[1.15fr_.95fr_.6fr_.7fr_1.6fr_14px] align-items-center gap-10 px-0 py-[10px] border-t border-[#F3F2F0] text-[12px] text-meta first:border-0"
                >
                  <span className="rt text-ink2">{r.when}</span>
                  <span className={`st flex items-center gap-5 text-[11.5px] font-medium ${r.status === "ok" ? "text-[#4E7D68]" : "text-[#B23B3B]"}`}>
                    <span className={`i w-[5px] h-[5px] rounded-full ${r.status === "ok" ? "bg-[#4E7D68]" : "bg-[#B23B3B]"}`} />
                    {r.status === "ok" ? "Succeeded" : "Failed"}
                  </span>
                  <span className="rd whitespace-nowrap">{r.dur}</span>
                  <span className="rg">{r.trigger}</span>
                  <span className="ro text-ink2 whitespace-nowrap overflow-hidden text-overflow-ellipsis">{r.file}</span>
                  <svg className="chev w-[12px] h-[12px] text-[#C4C2BD]" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 3.6 10.4 8 6 12.4" />
                  </svg>
                </div>
              ))}
            </div>

            <div className="card border border-line rounded-10 p-[16px_17px]">
              <h2 className="m-0 mb-12 text-[12.5px] font-semibold tracking-[-0.006em]">What it does</h2>
              {[
                ["Reads", "Data room folder ({folder})"],
                ["Groups findings by", "Corporate, commercial, employment, IP, litigation, tax"],
                ["Returns", "Summary document with citations"],
                ["Stops and asks", "Before writing to the matter"],
              ].map(([label, value]) => (
                <div key={label} className="kv flex justify-between gap-12 text-[12px] text-meta py-6 border-t border-[#F3F2F0]">
                  <span>{label}</span>
                  <b className="font-medium text-ink text-right">{value}</b>
                </div>
              ))}
            </div>
          </div>

          <div className="right w-[296px] shrink-0">
            <div className="card border border-line rounded-10 p-[16px_17px] mb-16">
              <h2 className="m-0 mb-12 text-[12.5px] font-semibold tracking-[-0.006em]">Configuration</h2>
              {[
                ["Model", "Harvey default"],
                ["Output", "Document"],
                ["Tools", "3"],
                ["Sources", "2"],
                ["Trigger", "Schedule · weekdays 09:00"],
              ].map(([label, value]) => (
                <div key={label} className="kv flex justify-between gap-12 text-[12px] text-meta py-6 border-t border-[#F3F2F0]">
                  <span>{label}</span>
                  <b className="font-medium text-ink text-right">{value}</b>
                </div>
              ))}
            </div>

            <div className="card border border-line rounded-10 p-[16px_17px] mb-16">
              <h2 className="m-0 mb-12 text-[12.5px] font-semibold tracking-[-0.006em]">Access</h2>
              <div className="kv flex justify-between gap-12 text-[12px] text-meta py-6 border-t border-[#F3F2F0]">
                <span>Shared with</span>
                <b className="font-medium text-ink text-right">M&A group</b>
              </div>
              <div className="people flex items-center gap-6 mt-4">
                <AvatarStack labels={["MT", "AK", "RS", "JL"]} />
                <span className="more text-[11.5px] text-faint ml-2">+9</span>
              </div>
              <div className="kv mt-10 pt-10 border-t border-[#F3F2F0]">
                <span>Runs as</span>
                <b className="font-medium text-ink text-right">Invoking user</b>
              </div>
            </div>

            <div className="card border border-line rounded-10 p-[16px_17px]">
              <h2 className="m-0 mb-12 text-[12.5px] font-semibold tracking-[-0.006em]">Versions</h2>
              {[
                { v: "v3", tag: "Current", when: "2 days ago" },
                { v: "v2", when: "18 Oct" },
                { v: "v1", when: "02 Oct" },
              ].map((ver) => (
                <div key={ver.v} className="ver flex items-center gap-8 text-[12px] text-meta py-[7px]_0">
                  <b className="font-medium text-ink">{ver.v}</b>
                  {ver.tag && <span className="tag text-[10px] font-semibold text-[#4E7D68] bg-[#F2F7F3] border-[#E1EDE5] rounded-4 p-[1px_5px]">{ver.tag}</span>}
                  <span style={{ marginLeft: "auto" }}>{ver.when}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
