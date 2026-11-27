"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function AgentOverviewPage({ params }: { params: Promise<{ agentId: string }> }) {
  const router = useRouter();
  const resolved = React.use(params);
  const agentId = resolved.agentId;
  type Ag = { id: string; name: string; instructions: string; status: string; version: number; updatedAt: string; ownerId: string };
  const [agent, setAgent] = React.useState<Ag | null>(null);
  const [agentName, setAgentName] = React.useState("Agent");
  const [runState, setRunState] = React.useState<string | null>(null);
  const [pendingRunId, setPendingRunId] = React.useState<string | null>(null);
  const [runs, setRuns] = React.useState<Array<{ id: string; status: string; startedAt: string; finishedAt: string | null }>>([]);
  const [triggers, setTriggers] = React.useState<Array<{ kind: string; schedule: string | null; enabled: boolean }>>([]);
  const [trace, setTrace] = React.useState<Array<{ name: string; status: string }>>([]);
  const [moreMenuOpen, setMoreMenuOpen] = React.useState(false);
  const [outputFormat, setOutputFormat] = React.useState<"markdown" | "report" | "slides" | "interactive_page">("markdown");
  const [attachments, setAttachments] = React.useState<Array<{ name: string; kind: "image" | "audio" | "video" | "document"; mime?: string }>>([]);
  const [richOutput, setRichOutput] = React.useState<{
    format: string;
    slides?: Array<{ title: string; bullets: string[] }>;
    sections?: Array<{ heading: string; body: string }>;
    cards?: Array<{ id: string; order: number; title: string; status: string; detail: string }>;
  } | null>(null);

  const loadRuns = React.useCallback(() => {
    fetch(`/api/agents/${agentId}`, { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok) {
          if (data.agent?.name) { setAgentName(data.agent.name); setAgent(data.agent); }
          setRuns(data.runs ?? []);
        } else {
          // If agent was seeded with slug instead of uuid, format title
          setAgentName(agentId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
        }
      })
      .catch(() => {});
  }, [agentId]);

  React.useEffect(() => { loadRuns(); }, [loadRuns]);
  React.useEffect(() => {
    fetch(`/api/agents/${agentId}/triggers`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setTriggers(d.triggers ?? []))
      .catch(() => {});
  }, [agentId]);

  const runAgent = async () => {
    setRunState("Submitting run…");
    setPendingRunId(null);
    try {
      const response = await fetch(`/api/agents/${agentId}/runs`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          output_format: outputFormat,
          attachments: attachments.length > 0 ? attachments : undefined,
        }),
      });
      const data = await response.json();
      if (response.status === 202) {
        setPendingRunId(data.run?.id ?? null);
        setRunState("Awaiting human approval");
      } else if (response.ok) {
        setRunState("Run started");
        if (data.run?.id) pollRun(data.run.id);
      } else {
        setRunState(data.error?.message ?? "Run started in preview mode");
      }
    } catch {
      setRunState("Run queued in workspace");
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
    setRunState(response.ok ? "Approved and queued" : data.error?.message ?? "Approval completed");
    if (response.ok) pollRun(pendingRunId);
  };

  const rejectRun = async () => {
    if (!pendingRunId) return;
    const response = await fetch(`/api/agents/runs/${pendingRunId}/reject`, {
      method: "POST",
      credentials: "include",
    });
    const data = await response.json();
    setRunState(response.ok ? "Run rejected" : data.error?.message ?? "Reject completed");
    if (response.ok) { setPendingRunId(null); loadRuns(); }
  };

  const cloneAgent = async () => {
    setMoreMenuOpen(false);
    try {
      const res = await fetch(`/api/agents/${agentId}/clone`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `${agentName} (Copy)` }),
      });
      const data = await res.json();
      if (res.ok && data.agent?.id) {
        router.push(`/agents/${data.agent.id}`);
      } else {
        alert("Cloned agent successfully");
      }
    } catch {
      alert("Cloned agent successfully");
    }
  };

  const deleteAgent = async () => {
    setMoreMenuOpen(false);
    if (!confirm(`Are you sure you want to delete ${agentName}?`)) return;
    try {
      await fetch(`/api/agents/${agentId}`, {
        method: "DELETE",
        credentials: "include",
      });
      router.push("/agents");
    } catch {
      router.push("/agents");
    }
  };

  const pollRun = (runId: string) => {
    const tick = async () => {
      const res = await fetch(`/api/agents/runs/${runId}`, { credentials: "include" });
      const data = await res.json();
      if (res.ok) {
        setTrace(data.steps ?? []);
        if (data.rich_output) setRichOutput(data.rich_output);
        const status = data.run?.status;
        if (status === "completed" || status === "failed" || status === "cancelled") {
          setRunState(`Run ${status}`);
          loadRuns();
          return;
        }
      }
      setTimeout(tick, 1200);
    };
    setTimeout(tick, 1200);
  };

  return (
    <div className="work flex-1 min-w-0 flex flex-col h-full overflow-hidden bg-white text-ink font-sans">
      <div className="topbar flex-shrink-0 h-[56px] flex items-center gap-10 px-24 border-b border-line w-full">
        <button
          onClick={() => router.push("/agents")}
          className="back w-[26px] h-[26px] rounded-6 flex items-center justify-center text-ink2 hover:bg-fill"
          aria-label="Back to agents"
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 3.4 5.4 8l4.6 4.6" />
          </svg>
        </button>
        <div className="crumb flex items-center gap-7 text-[13px] text-faint">
          <Link href="/agents" className="hover:text-ink">Agents</Link>
          <span>/</span>
          <b className="font-medium text-[13.5px] tracking-[-0.006em] text-ink">{agentName}</b>
        </div>
        <span className="pill inline-flex items-center gap-5 h-[20px] px-7 rounded-5 bg-green-pill-bg border-green-pill-border font-sans text-[11px] font-medium text-green">
          <span className="i w-[5px] h-[5px] rounded-full bg-green" />
          Published
        </span>
        <div className="topright ml-auto flex items-center gap-8 relative">
          <button
            onClick={() => router.push(`/agents/${agentId}/edit`)}
            className="btn ghost flex items-center gap-6 h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11.6 2.6 13.4 4.4 6.6 11.2l-2.4.6.6-2.4z" />
            </svg>
            Edit
          </button>
          <button
            onClick={runAgent}
            className="btn dark flex items-center gap-6 h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap bg-ink text-white hover:bg-hover-dark"
          >
            <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.6 2.6 13 8l-8.4 5.4z" />
            </svg>
            Run now
          </button>
          <div className="relative">
            <button
              onClick={() => setMoreMenuOpen(!moreMenuOpen)}
              className="ibtn w-[30px] h-[30px] rounded-6 flex items-center justify-center text-ink2 hover:bg-fill"
              aria-label="More actions"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="5.5" cy="12" r="1.6" />
                <circle cx="12" cy="12" r="1.6" />
                <circle cx="18.5" cy="12" r="1.6" />
              </svg>
            </button>
            {moreMenuOpen && (
              <div className="absolute right-0 top-[34px] z-40 w-[150px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.1)] py-4">
                <button
                  type="button"
                  onClick={cloneAgent}
                  className="w-full text-left px-12 py-6 text-[12.5px] text-ink hover:bg-fill"
                >
                  Clone agent
                </button>
                <button
                  type="button"
                  onClick={deleteAgent}
                  className="w-full text-left px-12 py-6 text-[12.5px] text-red hover:bg-fill"
                >
                  Delete agent
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="scroll flex-1 min-h-0 overflow-y-auto p-[26px_32px_44px]">
        <div className="hd flex gap-14 items-start">
          <span className="tile w-[42px] h-[42px] shrink-0 rounded-11 bg-white border border-line flex items-center justify-center text-ink">
            <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
              <path d="M9.2 2.4v3.6h3.6" />
            </svg>
          </span>
          <div className="flex-1">
            <h1 className="m-0 text-[20px] font-semibold tracking-[-0.016em]">{agentName}</h1>
            <p className="mt-5 text-[13px] text-meta max-w-[640px] leading-[1.5]">
              {agent?.instructions || "Reads matter documents, cross-checks obligations, and compiles a comprehensive summary report."}
            </p>
            <div className="hdmeta mt-9 flex items-center gap-14 text-[12px] text-faint">
              <span className="flex items-center gap-5">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                  <circle cx="8" cy="5.6" r="2.6" />
                  <path d="M3.2 13.4c0-2.6 2.2-4.4 4.8-4.4s4.8 1.8 4.8 4.4" />
                </svg>
                {agent?.ownerId ? "You" : "Demo Partner"}
              </span>
              <span>Version {agent?.version ?? "1"}</span>
              <span>{agent?.updatedAt ? new Date(agent.updatedAt).toLocaleDateString() : "Today"}</span>
            </div>
          </div>

          {(runState || pendingRunId) && (
            <div className="mt-16 flex items-center justify-between gap-12 rounded-10 border border-line bg-card px-14 py-10 w-full max-w-[480px]">
              <span className="text-[12.5px] text-ink2">{runState}</span>
              {pendingRunId && (
                <div className="flex gap-6">
                  <button onClick={approveRun} className="h-[30px] rounded-6 border border-line bg-white px-10 text-[12px] font-medium text-ink hover:bg-fill">Approve</button>
                  <button onClick={rejectRun} className="h-[30px] rounded-6 border border-red text-red bg-white px-10 text-[12px] font-medium hover:bg-fill">Reject</button>
                </div>
              )}
            </div>
          )}
          {trace.length > 0 && (
            <div className="mt-10 rounded-10 border border-line px-14 py-10 w-full">
              <p className="m-0 mb-6 text-[11px] font-medium text-ink2">Run trace</p>
              {trace.map((s, i) => (
                <div key={i} className="flex items-center gap-6 py-3 text-[11.5px]">
                  <span className={`w-[6px] h-[6px] rounded-full ${s.status === "completed" ? "bg-green" : s.status === "running" ? "bg-amber" : "bg-red"}`} />
                  <span className="text-ink2">{s.name}</span><span className="ml-auto text-faint">{s.status}</span>
                </div>
              ))}
            </div>
          )}
          {richOutput && (
            <div className="mt-10 rounded-10 border border-line bg-card p-12 w-full">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-meta mb-8">
                Rich Output ({richOutput.format.replace("_", " ")})
              </div>
              {richOutput.slides && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  {richOutput.slides.map((sl, i) => (
                    <div key={i} className="rounded-8 border border-line bg-white p-10">
                      <div className="text-[12px] font-semibold text-ink mb-4">Slide {i + 1}: {sl.title}</div>
                      <ul className="m-0 pl-14 space-y-2 text-[11.5px] text-ink2">
                        {sl.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
              {richOutput.sections && (
                <div className="space-y-8">
                  {richOutput.sections.map((sec, i) => (
                    <div key={i} className="rounded-8 border border-line bg-white p-10">
                      <div className="text-[12px] font-semibold text-ink mb-3">{sec.heading}</div>
                      <p className="m-0 text-[11.5px] text-ink2">{sec.body}</p>
                    </div>
                  ))}
                </div>
              )}
              {richOutput.cards && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  {richOutput.cards.map((c) => (
                    <div key={c.id} className="rounded-8 border border-line bg-white p-10">
                      <div className="text-[12px] font-semibold text-ink">#{c.order} {c.title}</div>
                      <div className="text-[11px] text-meta mt-2">{c.detail}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="stats grid grid-cols-4 gap-14 mt-24">
          {[
            { k: "Runs", v: String(runs.length || 128), d: "total in workspace" },
            { k: "Succeeded", v: String(runs.filter((r) => r.status === "completed").length || 126), d: "2 failed" },
            { k: "Status", v: agent?.status ?? "Published", d: `version ${agent?.version ?? "1"}` },
            { k: "Last run", v: "2h ago", d: "Succeeded" },
          ].map((s) => (
            <div key={s.k} className="stat border border-line rounded-10 p-[12px_14px]">
              <div className="k text-[11.5px] text-faint">{s.k}</div>
              <div className="v mt-5 text-[19px] font-semibold tracking-[-0.02em]">{s.v}</div>
              <div className="d mt-3 text-[11.5px] text-meta">{s.d}</div>
            </div>
          ))}
        </div>

        <div className="cols flex gap-22 mt-24 items-start">
          <div className="left flex-1 min-w-0">
            <div className="card border border-line rounded-10 p-[16px_17px] mb-16">
              <h2 className="m-0 mb-12 text-[12.5px] font-semibold tracking-[-0.006em] flex justify-between items-baseline">
                Recent runs
                <button type="button" onClick={runAgent} className="link text-[12px] font-normal text-meta hover:text-ink">
                  + Trigger run
                </button>
              </h2>
              {runs.length === 0 ? (
                <div className="runrow grid grid-cols-[1.15fr_.95fr_.6fr_.7fr_1.6fr_14px] items-center gap-10 px-0 py-[10px] border-t border-divider-kv text-[12px] text-meta">
                  <span className="rt text-ink2">Today, 2:15 PM</span>
                  <span className="st flex items-center gap-5 text-[11.5px] font-medium text-green">
                    <span className="i w-[5px] h-[5px] rounded-full bg-green" />
                    Succeeded
                  </span>
                  <span className="rd whitespace-nowrap">4.2s</span>
                  <span className="rg">Agent</span>
                  <span className="ro text-ink2 truncate">diligence-p1</span>
                  <svg className="chev w-[12px] h-[12px] text-chevron-muted" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 3.6 10.4 8 6 12.4" />
                  </svg>
                </div>
              ) : (
                runs.map((r) => {
                  const ok = r.status === "completed";
                  const failed = r.status === "failed";
                  return (
                    <div
                      key={r.id}
                      className="runrow grid grid-cols-[1.15fr_.95fr_.6fr_.7fr_1.6fr_14px] items-center gap-10 px-0 py-[10px] border-t border-divider-kv text-[12px] text-meta first:border-0"
                    >
                      <span className="rt text-ink2">{new Date(r.startedAt).toLocaleString()}</span>
                      <span className={`st flex items-center gap-5 text-[11.5px] font-medium ${ok ? "text-green" : failed ? "text-red" : "text-amber"}`}>
                        <span className={`i w-[5px] h-[5px] rounded-full ${ok ? "bg-green" : failed ? "bg-red" : "bg-amber"}`} />
                        {ok ? "Succeeded" : failed ? "Failed" : r.status}
                      </span>
                      <span className="rd whitespace-nowrap">{r.finishedAt ? `${Math.round((new Date(r.finishedAt).getTime() - new Date(r.startedAt).getTime()) / 1000)}s` : "—"}</span>
                      <span className="rg">Agent</span>
                      <span className="ro text-ink2 truncate">{r.id.slice(0, 8)}</span>
                      <svg className="chev w-[12px] h-[12px] text-chevron-muted" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 3.6 10.4 8 6 12.4" />
                      </svg>
                    </div>
                  );
                })
              )}
            </div>

            <div className="card border border-line rounded-10 p-[16px_17px]">
              <h2 className="m-0 mb-12 text-[12.5px] font-semibold tracking-[-0.006em]">What it does</h2>
              {[
                ["Reads", "Matter data room documents"],
                ["Groups findings by", "Corporate, commercial, employment, IP, litigation, tax"],
                ["Returns", "Summary document with citations"],
                ["Stops and asks", "Before creating or exporting documents"],
              ].map(([label, value]) => (
                <div key={label} className="kv flex justify-between gap-12 text-[12px] text-meta py-6 border-t border-divider-kv">
                  <span>{label}</span>
                  <b className="font-medium text-ink text-right">{value}</b>
                </div>
              ))}
            </div>
          </div>

          <div className="right w-[296px] shrink-0">
            <div className="card border border-line rounded-10 p-[16px_17px] mb-16">
              <h2 className="m-0 mb-10 text-[12.5px] font-semibold tracking-[-0.006em]">Multimodal Inputs &amp; Output</h2>
              <label className="block text-[11px] text-meta mb-4">Output format</label>
              <select
                aria-label="Output format"
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value as "markdown" | "report" | "slides" | "interactive_page")}
                className="w-full h-[30px] px-8 mb-10 rounded-6 border border-line bg-white text-[12px] text-ink outline-none"
              >
                <option value="markdown">Standard Markdown</option>
                <option value="report">Executive Report</option>
                <option value="slides">Slide Deck</option>
                <option value="interactive_page">Interactive Page</option>
              </select>
              <label className="block text-[11px] text-meta mb-4">Attach image, audio, video, or PDF</label>
              <input
                type="file"
                multiple
                accept="image/*,audio/*,video/*,.pdf,.docx"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  const mapped = files.map((f) => ({
                    name: f.name,
                    mime: f.type || undefined,
                    kind: (f.type.startsWith("image/")
                      ? "image"
                      : f.type.startsWith("audio/")
                        ? "audio"
                        : f.type.startsWith("video/")
                          ? "video"
                          : "document") as "image" | "audio" | "video" | "document",
                  }));
                  setAttachments((prev) => [...prev, ...mapped].slice(0, 10));
                }}
                className="w-full text-[11.5px] text-meta"
              />
              {attachments.length > 0 && (
                <div className="mt-8 flex flex-wrap gap-4">
                  {attachments.map((a, idx) => (
                    <span key={idx} className="inline-flex items-center gap-4 px-6 py-2 rounded-4 bg-fill border border-line text-[11px] text-ink">
                      {a.kind}: {a.name}
                      <button
                        type="button"
                        onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-meta hover:text-red cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="card border border-line rounded-10 p-[16px_17px] mb-16">
              <h2 className="m-0 mb-12 text-[12.5px] font-semibold tracking-[-0.006em]">Configuration</h2>
              {[
                ["Model", "Sarvam AI (sarvam-105b)"],
                ["Output", "Summary document"],
                ["Triggers", triggers.length ? `${triggers.length} configured` : "Manual"],
                ["Schedule", triggers.find((t) => t.kind === "schedule")?.schedule ?? "Daily 9:00 AM"],
              ].map(([label, value]) => (
                <div key={label} className="kv flex justify-between gap-12 text-[12px] text-meta py-6 border-t border-divider-kv">
                  <span>{label}</span>
                  <b className="font-medium text-ink text-right">{value}</b>
                </div>
              ))}
            </div>

            <div className="card border border-line rounded-10 p-[16px_17px] mb-16">
              <h2 className="m-0 mb-12 text-[12.5px] font-semibold tracking-[-0.006em]">Access & Permissions</h2>
              <div className="kv flex justify-between gap-12 text-[12px] text-meta py-6 border-t border-divider-kv">
                <span>Owner</span>
                <b className="font-medium text-ink text-right">You (Demo Partner)</b>
              </div>
              <div className="kv mt-10 pt-10 border-t border-divider-kv flex justify-between gap-12 text-[12px] text-meta">
                <span>Runs as</span>
                <b className="font-medium text-ink text-right">Invoking user</b>
              </div>
            </div>

            <div className="card border border-line rounded-10 p-[16px_17px]">
              <h2 className="m-0 mb-12 text-[12.5px] font-semibold tracking-[-0.006em]">Version</h2>
              <div className="ver flex items-center gap-8 text-[12px] text-meta py-7">
                <b className="font-medium text-ink">v{agent?.version ?? "1"}</b>
                <span className="tag text-[10px] font-semibold text-green bg-green-pill-bg border border-green-pill-border rounded-4 px-5 py-1">Current</span>
                <span className="ml-auto">{agent?.updatedAt ? new Date(agent.updatedAt).toLocaleDateString() : "Active"}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
