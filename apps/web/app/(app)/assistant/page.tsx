"use client";

import * as React from "react";
import Link from "next/link";
import { Dialog, EmptyState, ErrorState, Skeleton, Spinner } from "@harvey/ui";

type DemoState = "idle" | "loading" | "empty" | "submitting" | "error" | "no-sources";

const groupIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6.1" cy="5.9" r="2.2" />
    <path d="M2.4 12.9c0-2 1.7-3.4 3.7-3.4s3.7 1.4 3.7 3.4" />
    <path d="M10.6 4.2a2 2 0 0 1 0 3.8M11.4 9.7c1.4.3 2.3 1.5 2.3 3.2" />
  </svg>
);

const documentIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3.4" y="2.4" width="9.2" height="11.2" rx="1.4" />
    <path d="M5.9 5.6h4.2M5.9 8h4.2M5.9 10.4h2.5" />
  </svg>
);

const workflows = [
  {
    title: "Draft a client alert",
    meta: "Draft · 5 steps",
    kind: "Draft",
    steps: 5,
    icon: (
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2.6 13.4l.4-2.7 7.2-7.2a1.15 1.15 0 0 1 1.6 0l.7.7a1.15 1.15 0 0 1 0 1.6l-7.2 7.2z" />
      </svg>
    ),
  },
  { title: "Generate post-closing timeline", meta: "Output · 2 steps", kind: "Output", steps: 2, icon: documentIcon },
  {
    title: "Extract chronology of key events",
    meta: "Review · 2 steps",
    kind: "Review",
    steps: 2,
    icon: (
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 3.1H4.2a1.4 1.4 0 0 0-1.4 1.4v7.9a1.4 1.4 0 0 0 1.4 1.4H8" />
        <path d="M8 3.1h3.8a1.4 1.4 0 0 1 1.4 1.4v7.9a1.4 1.4 0 0 1-1.4 1.4H8" />
        <path d="M8 3.1v10.7M5.4 6h1.2M5.4 8.4h1.2M9.6 6h1.2M9.6 8.4h1.2" />
      </svg>
    ),
  },
  { title: "Extract terms from stock purchase agreements", meta: "Output · 2 steps", kind: "Output", steps: 2, icon: documentIcon },
];

// Fixture list for the "View all" panel until the workflows endpoint exists.
const allWorkflows = Array.from({ length: 200 }, (_, index) => {
  const base = workflows[index % workflows.length];
  const round = Math.floor(index / workflows.length) + 1;
  return {
    title: round === 1 ? base.title : `${base.title} (${round})`,
    kind: base.kind,
    steps: base.steps,
    owner: (index % 5) + 1,
  };
});

const plus = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <path d="M8 3.4v9.2M3.4 8h9.2" />
  </svg>
);

function SourceChip({
  label,
  plain = false,
  connected,
  onToggle,
  icon,
}: {
  label: string;
  plain?: boolean;
  connected: boolean;
  onToggle: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={connected}
      onClick={onToggle}
      className={`chip flex items-center gap-[8px] h-[39px] pl-[2.5px] pr-[11.5px] border border-line rounded-[8px] text-[13px] tracking-[-0.005em] text-ink2 whitespace-nowrap hover:bg-hover-ghost-bg hover:border-hover-ghost-border active:bg-fill ${connected ? "bg-fill" : "bg-white"}`}
    >
      <span className={`ci w-[29px] h-[29px] rounded-[7px] flex items-center justify-center overflow-hidden shrink-0 ${plain ? "bg-white border border-chip-plain-bg" : "bg-fill"}`}>
        {icon}
      </span>
      <span className="truncate max-w-[150px]" title={label}>{label}</span>
      <span className="plus flex items-center text-ink2 ml-[1px]">
        {connected ? (
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8.4l3.1 3.1L13 4.6" />
          </svg>
        ) : plus}
      </span>
    </button>
  );
}

function WorkflowListDialog({ onClose }: { onClose: () => void }) {
  const [shown, setShown] = React.useState(4);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="all-workflows-title"
        className="w-[720px] max-w-[calc(100%-40px)] max-h-[calc(100%-80px)] overflow-auto border border-line rounded-[12px] bg-white p-[24px]"
      >
        <div className="flex items-center justify-between mb-[16px]">
          <h2 id="all-workflows-title" className="text-[13.5px] font-semibold text-ink">All workflows</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-[24px] h-[24px] rounded-[6px] flex items-center justify-center text-meta hover:bg-fill hover:text-ink active:bg-hover-tb"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
              <path d="M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2" />
            </svg>
          </button>
        </div>

        <div className="border border-line rounded-[8px] overflow-hidden">
          <div className="h-[38px] flex items-center px-[12px] bg-fill text-[11.5px] font-semibold text-meta">
            <span className="flex-1">Workflow</span>
            <span className="w-[120px]">Kind</span>
            <span className="w-[80px]">Steps</span>
            <span className="w-[80px]">Owner</span>
          </div>
          {allWorkflows.slice(0, shown).map((item, index) => (
            <div key={`${item.title}-${index}`} className="h-[46px] flex items-center px-[12px] border-t border-line text-[13.5px]">
              <span className="flex-1 truncate pr-[12px]" title={item.title}>{item.title}</span>
              <span className="w-[120px] text-meta text-[11.5px]">{item.kind}</span>
              <span className="w-[80px] text-meta text-[11.5px]">{item.steps}</span>
              <span className="w-[80px] text-meta text-[11.5px]">{item.owner}</span>
            </div>
          ))}
          <div className="h-[46px] flex items-center justify-between px-[12px] border-t border-line">
            <span className="text-[11.5px] text-meta">Showing {shown} of {allWorkflows.length}</span>
            <button
              type="button"
              onClick={() => setShown((count) => Math.min(count + 8, allWorkflows.length))}
              disabled={shown >= allWorkflows.length}
              className="h-[28px] px-[10px] border border-line rounded-[6px] bg-white text-[12.5px] text-ink2 hover:bg-hover-ghost-bg hover:border-hover-ghost-border active:bg-fill"
            >
              Load more
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AssistantPage() {
  const [prompt, setPrompt] = React.useState("");
  const [demoState, setDemoState] = React.useState<DemoState>("idle");
  const [fieldError, setFieldError] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [listOpen, setListOpen] = React.useState(false);
  const [sourcesOpen, setSourcesOpen] = React.useState(false);
  const [promptsOpen, setPromptsOpen] = React.useState(false);
  const [customizeOpen, setCustomizeOpen] = React.useState(false);
  const [connectedSources, setConnectedSources] = React.useState<string[]>([]);
  const [tone, setTone] = React.useState("Standard");

  React.useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("state");
    if (value === "loading" || value === "empty" || value === "submitting" || value === "error" || value === "no-sources") {
      setDemoState(value);
    }
  }, []);

  React.useEffect(() => {
    if (demoState === "submitting") setSubmitting(true);
    if (demoState === "error") setError("Couldn't reach Harvey. Your question wasn't sent.");
  }, [demoState]);

  const ask = React.useCallback(() => {
    if (!prompt.trim()) {
      setFieldError(true);
      return;
    }
    setFieldError(false);
    setError(null);
    setSubmitting(true);
    // No assistant API in M1 — fail closed with a clear, non-blocking error.
    Promise.resolve().then(() => {
      setSubmitting(false);
      setError("Couldn't reach Harvey. Your question wasn't sent.");
    });
  }, [prompt]);

  const retry = React.useCallback(() => {
    setError(null);
    ask();
  }, [ask]);

  const toggleSource = React.useCallback((label: string) => {
    setConnectedSources((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );
  }, []);

  const improve = React.useCallback(() => {
    if (!prompt.trim()) {
      setFieldError(true);
      return;
    }
    setPrompt(`Provide a thorough, citation-backed answer to: ${prompt.trim()}`);
  }, [prompt]);

  const applyPrompt = React.useCallback((text: string) => {
    setPrompt(text);
    setFieldError(false);
    setPromptsOpen(false);
  }, []);

  const showWorkflowsEmpty = demoState === "empty";
  const showWorkflowsLoading = demoState === "loading";

  return (
    <>
      <section className="hero flex-1 flex flex-col items-center min-h-0 px-40">
        <h1 className="wordmark mt-[16.3px] font-serif font-normal text-[36px] leading-[1.1] tracking-[0.005em] text-ink">
          Harvey
        </h1>

        <div className="quick flex gap-[13px] mt-[48.2px]">
          <Link href="/drafts/new" className="quick-btn flex items-center gap-[9px] h-[39px] pl-[6px] pr-[12px] border border-line rounded-[8px] bg-white text-[13.5px] tracking-[-0.005em] text-ink2 hover:bg-hover-ghost-bg hover:border-hover-ghost-border active:bg-fill">
            <span className="qi w-[26px] h-[26px] rounded-[6px] bg-fill flex items-center justify-center text-blue">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.2 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V6.4z" />
                <path d="M9.6 11.2l3.3-3.3a1 1 0 0 0-1.4-1.4l-3.3 3.3-.4 1.8z" />
              </svg>
            </span>
            Create draft document
          </Link>
          <Link href="/tables/new" className="quick-btn flex items-center gap-[9px] h-[39px] pl-[6px] pr-[12px] border border-line rounded-[8px] bg-white text-[13.5px] tracking-[-0.005em] text-ink2 hover:bg-hover-ghost-bg hover:border-hover-ghost-border active:bg-fill">
            <span className="qi w-[26px] h-[26px] rounded-[6px] bg-fill flex items-center justify-center text-blue">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2.3" y="2.6" width="11.4" height="10.8" rx="1.9" />
                <path d="M2.3 6.5h11.4M6.7 6.5v6.9" />
              </svg>
            </span>
            Create review table
          </Link>
        </div>

        <div className="composer w-full max-w-[829px] mt-[73.5px] flex flex-col">
          <div className="ctx flex items-center gap-[27px] h-[20px] pl-[12px]">
            <Link href="/vault" className="ctx-btn flex items-center gap-[8px] text-[13.5px] tracking-[-0.005em] text-ink">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1.9 4.9a1.5 1.5 0 0 1 1.5-1.5h2.4l1.5 1.7h4.9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5H3.4a1.5 1.5 0 0 1-1.5-1.5z" />
                <circle cx="11.6" cy="11" r="1.9" fill="#fff" />
              </svg>
              Choose project
            </Link>
            <Link href="/vault" className="ctx-btn flex items-center gap-[8px] text-[13.5px] tracking-[-0.005em] text-ink">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2.2" y="4.9" width="11.6" height="8.6" rx="1.6" />
                <path d="M5.9 4.9V3.7a1.2 1.2 0 0 1 1.2-1.2h1.8a1.2 1.2 0 0 1 1.2 1.2v1.2" />
                <path d="M2.2 8.6h11.6" />
              </svg>
              Set client matter
            </Link>
          </div>

          <div className={`prompt mt-[10.3px] h-[191px] bg-fill rounded-[12px] flex flex-col p-[15px_12px] ${fieldError ? "border border-red" : ""}`}>
            <textarea
              className="flex-1 w-full border-none bg-transparent resize-none outline-none font-sans text-[15px] leading-[1.45] text-ink px-[6px] placeholder:text-meta"
              placeholder="Ask Harvey anything..."
              aria-invalid={fieldError}
              aria-describedby={fieldError ? "prompt-error" : undefined}
              value={prompt}
              onChange={(event) => {
                setPrompt(event.target.value);
                if (fieldError) setFieldError(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  setPrompt("");
                  setFieldError(false);
                }
              }}
            />
            {fieldError && (
              <span id="prompt-error" className="text-[11.5px] text-red mb-[4px]">Enter a question before asking Harvey.</span>
            )}
            <div className="prompt-bar flex items-center h-[32px]">
              <button onClick={() => setSourcesOpen(true)} className="tb flex items-center gap-[7px] h-[28px] px-[8px] pl-[6px] rounded-[6px] text-[13px] tracking-[-0.005em] text-ink2 whitespace-nowrap hover:bg-hover-tb active:bg-hover-tb">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                  <path d="M8 3.4v9.2M3.4 8h9.2" />
                </svg>
                Files and sources
              </button>
              <button onClick={() => setPromptsOpen(true)} className="tb flex items-center gap-[7px] h-[28px] px-[8px] rounded-[6px] text-[13px] tracking-[-0.005em] text-ink2 whitespace-nowrap hover:bg-hover-tb active:bg-hover-tb">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                  <path d="M2.6 4.6h7.2M2.6 8h7.2M2.6 11.4h7.2" />
                  <path d="M12.4 6.5v4.2M10.3 8.6h4.2" />
                </svg>
                Prompts
              </button>
              <span className="tb-sep w-[1px] h-[14px] bg-sep mx-[7px]" />
              <button onClick={() => setCustomizeOpen(true)} className="tb flex items-center gap-[7px] h-[28px] px-[8px] rounded-[6px] text-[13px] tracking-[-0.005em] text-ink2 whitespace-nowrap hover:bg-hover-tb active:bg-hover-tb">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.4 5.4h3.1M9 5.4h4.6M2.4 10.6h4.6M9.9 10.6h3.7" />
                  <circle cx="7.3" cy="5.4" r="1.55" />
                  <circle cx="8.1" cy="10.6" r="1.55" />
                </svg>
                Customize
              </button>
              <button onClick={improve} className="tb flex items-center gap-[7px] h-[28px] px-[8px] rounded-[6px] text-[13px] tracking-[-0.005em] text-ink2 whitespace-nowrap hover:bg-hover-tb active:bg-hover-tb">
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11.35 2.45a1.45 1.45 0 0 1 2.05 2.05l-7.5 7.5-3.05.9.9-3.05z" />
                  <path d="M9.55 4.25 11.6 6.3" />
                  <path d="M3.6 1.7l.46 1.26 1.26.46-1.26.46-.46 1.26-.46-1.26-1.26-.46 1.26-.46z" fill="currentColor" stroke="none" />
                  <path d="M1.85 7.05v1.85M.92 7.97h1.85" />
                  <path d="M9.85 12.5v2.1M8.8 13.55h2.1" />
                </svg>
                Improve
              </button>
              <button
                type="button"
                onClick={ask}
                disabled={submitting}
                aria-disabled={submitting}
                className={`ask ml-auto h-[32px] px-[14px] rounded-[8px] text-white text-[13.5px] tracking-[-0.005em] hover:bg-hover-dark active:bg-hover-dark ${submitting ? "bg-faint opacity-100 cursor-not-allowed pointer-events-none" : "bg-ink"}`}
              >
                {submitting ? <Spinner tone="inverse" label="Asking Harvey…" /> : "Ask Harvey"}
              </button>
            </div>
          </div>

          {error && (
            <ErrorState className="mt-[8px]" message={error} action="Retry" onAction={retry} />
          )}

          {demoState === "no-sources" ? (
            <EmptyState
              className="mt-[8px]"
              text="No sources connected to this workspace."
              action="Add a source"
              onAction={() => setListOpen(true)}
            />
          ) : (
            <>
              <div className="chips flex justify-center gap-[9px] mt-[8.6px]">
                <SourceChip plain label="iManage" connected={connectedSources.includes("iManage")} onToggle={() => toggleSource("iManage")} icon={
                  <svg width="23" height="23" viewBox="0 0 20 20">
                    <path d="M4.4 10.4c0-2.7 2.1-4.8 5.2-4.8 3 0 5.7 1.9 6.1 4.7.4 2.8-2.5 4.9-5.7 4.9s-5.6-2-5.6-4.8z" fill="#1B22D6" />
                    <path d="M4.6 8.9c.7-1.9 2.5-3.1 4.5-3.3" stroke="#28CDF2" strokeWidth="1.8" fill="none" strokeLinecap="round" />
                    <path d="M8.3 12.2V9.1m0 0l1.6 2.1 1.6-2.1v3.1" stroke="#fff" strokeWidth="1.15" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                } />
                <SourceChip label="LexisNexis" connected={connectedSources.includes("LexisNexis")} onToggle={() => toggleSource("LexisNexis")} icon={
                  <svg width="22" height="22" viewBox="0 0 20 20" role="img" aria-label="LexisNexis">
                    <rect width="20" height="20" rx="4.2" fill="#D8232A" />
                    <path d="M6.3 5.1h2.05v6.45h4.95v1.85H6.3z" fill="#fff" />
                  </svg>
                } />
                <SourceChip label="Web search" connected={connectedSources.includes("Web search")} onToggle={() => toggleSource("Web search")} icon={
                  <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="#3B7EA1" strokeWidth="1.25">
                    <circle cx="8" cy="8" r="5.6" />
                    <path d="M2.5 8h11" />
                    <path d="M8 2.4c2.9 3.4 2.9 7.8 0 11.2-2.9-3.4-2.9-7.8 0-11.2z" />
                  </svg>
                } />
                <SourceChip label="EDGAR" connected={connectedSources.includes("EDGAR")} onToggle={() => toggleSource("EDGAR")} icon={
                  <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="#3B7EA1" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.2 6.2 8 3l5.8 3.2" />
                    <path d="M3.9 6.9v4.6M6.5 6.9v4.6M9.5 6.9v4.6M12.1 6.9v4.6" />
                    <path d="M2.2 12.5h11.6" />
                  </svg>
                } />
              </div>

              <div className="chips flex justify-center gap-[9px] mt-[8.6px]">
                <SourceChip label="Whitford Lane" connected={connectedSources.includes("Whitford Lane")} onToggle={() => toggleSource("Whitford Lane")} icon={
                  <svg width="22" height="22" viewBox="0 0 20 20">
                    <defs>
                      <linearGradient id="wsa2" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#3E4B4E" />
                        <stop offset=".55" stopColor="#2A3336" />
                        <stop offset="1" stopColor="#1B2225" />
                      </linearGradient>
                    </defs>
                    <rect width="20" height="20" rx="3" fill="url(#wsa2)" />
                    <circle cx="3.1" cy="7.2" r="1.5" fill="#fff" opacity=".5" />
                    <circle cx="14.1" cy="8.6" r="1.5" fill="#fff" opacity=".38" />
                    <rect x="5.1" y="0" width="1.5" height="20" fill="#F4F5F4" opacity=".9" />
                    <rect x="0" y="17.4" width="20" height="2.6" fill="#fff" opacity=".12" />
                  </svg>
                } />
                <SourceChip label="Casablanca Agreements" connected={connectedSources.includes("Casablanca Agreements")} onToggle={() => toggleSource("Casablanca Agreements")} icon={
                  <svg width="22" height="22" viewBox="0 0 20 20">
                    <defs>
                      <linearGradient id="wsa3" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#3E4B4E" />
                        <stop offset=".55" stopColor="#2A3336" />
                        <stop offset="1" stopColor="#1B2225" />
                      </linearGradient>
                    </defs>
                    <rect width="20" height="20" rx="3" fill="url(#wsa3)" />
                    <circle cx="3.1" cy="7.2" r="1.5" fill="#fff" opacity=".5" />
                    <circle cx="14.1" cy="8.6" r="1.5" fill="#fff" opacity=".38" />
                    <rect x="5.1" y="0" width="1.5" height="20" fill="#F4F5F4" opacity=".9" />
                    <rect x="0" y="17.4" width="20" height="2.6" fill="#fff" opacity=".12" />
                  </svg>
                } />
              </div>
            </>
          )}
        </div>
      </section>

      <section className="workflows flex-shrink-0 px-40 pb-46">
        <div className="wf-head flex items-center justify-between h-[20px] mb-[16px]">
          <span className="wf-title text-[13px] tracking-[-0.005em] text-meta">
            Recommended workflows
          </span>
          <div className="wf-actions flex items-center gap-[20px] pr-[10px]">
            <button onClick={() => setListOpen(true)} className="flex items-center gap-[6px] text-[12.5px] text-meta hover:text-ink active:text-ink2">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                <circle cx="7.1" cy="7.1" r="4.5" />
                <path d="M10.5 10.5 13.3 13.3" />
              </svg>
              Search
            </button>
            <button onClick={() => setListOpen(true)} className="text-[12.5px] text-meta hover:text-ink active:text-ink2">View all</button>
          </div>
        </div>

        {showWorkflowsLoading ? (
          <>
            <div className="mb-[8px]"><Spinner label="Loading workflows…" /></div>
            <div className="wf-grid grid grid-cols-4 gap-[16px]">
              {workflows.map((item) => (
                <div key={item.title} className="card h-[111px] bg-card rounded-[8px] p-[16px] flex flex-col justify-between">
                  <Skeleton className="w-[60%] h-[11px]" />
                  <Skeleton className="w-[35%] h-[11px]" />
                </div>
              ))}
            </div>
          </>
        ) : showWorkflowsEmpty ? (
          <EmptyState text="No recommended workflows yet." action="Browse all workflows" onAction={() => setListOpen(true)} />
        ) : (
          <div className="wf-grid grid grid-cols-4 gap-[16px]">
            {workflows.map((item) => (
              <Link key={item.title} href="/workflows" className="card h-[111px] bg-card rounded-[8px] p-[16px] flex flex-col justify-between text-left hover:bg-hover-card active:bg-fill transition-colors duration-120">
                <span className="card-title line-clamp-2 text-[13.5px] leading-[1.35] tracking-[-0.005em] text-ink" title={item.title}>
                  {item.title}
                </span>
                <span className="card-meta flex items-center justify-between text-meta">
                  <span className="left flex items-center gap-[7px] text-[12.5px] tracking-[-0.005em]">
                    {item.icon}
                    {item.meta}
                  </span>
                  {groupIcon}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <Dialog open={sourcesOpen} onClose={() => setSourcesOpen(false)} title="Files and sources" width={480}>
        <p className="text-[12.5px] text-meta mb-[12px]">Choose which sources this question can use.</p>
        <div className="border border-line rounded-[8px] overflow-hidden">
          {["iManage", "LexisNexis", "Web search", "EDGAR", "Whitford Lane", "Casablanca Agreements"].map((source) => (
            <button
              key={source}
              type="button"
              onClick={() => toggleSource(source)}
              aria-pressed={connectedSources.includes(source)}
              className={`w-full h-[38px] px-[12px] flex items-center justify-between text-left text-[13px] text-ink border-t border-line first:border-t-0 ${connectedSources.includes(source) ? "bg-fill" : "hover:bg-card"}`}
            >
              {source}
              <span className={`text-[12.5px] ${connectedSources.includes(source) ? "text-green" : "text-meta"}`}>
                {connectedSources.includes(source) ? "Included" : "Not included"}
              </span>
            </button>
          ))}
        </div>
        <div className="flex justify-end mt-[16px]">
          <button type="button" onClick={() => setSourcesOpen(false)} className="h-[32px] px-[14px] rounded-[8px] bg-ink text-white text-[13.5px] hover:bg-hover-dark active:bg-hover-dark">Done</button>
        </div>
      </Dialog>

      <Dialog open={promptsOpen} onClose={() => setPromptsOpen(false)} title="Prompts" width={480}>
        <p className="text-[12.5px] text-meta mb-[12px]">Saved prompts for this workspace.</p>
        <div className="border border-line rounded-[8px] overflow-hidden">
          {[
            "Summarise the key obligations in this agreement.",
            "List every termination right with a citation to its clause and page.",
            "Compare this draft against the prior version and flag changes.",
          ].map((saved) => (
            <button
              key={saved}
              type="button"
              onClick={() => applyPrompt(saved)}
              className="w-full min-h-[46px] px-[12px] py-[8px] text-left text-[13px] text-ink border-t border-line first:border-t-0 hover:bg-fill active:bg-hover-card"
            >
              {saved}
            </button>
          ))}
        </div>
      </Dialog>

      <Dialog open={customizeOpen} onClose={() => setCustomizeOpen(false)} title="Customize" width={480}>
        <p className="text-[12.5px] text-meta mb-[12px]">Answer length</p>
        <div className="flex flex-col gap-[4px]">
          {["Concise", "Standard", "Detailed"].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setTone(option)}
              aria-pressed={tone === option}
              className={`h-[38px] px-[12px] rounded-[6px] flex items-center justify-between text-left text-[13px] text-ink ${tone === option ? "bg-fill" : "hover:bg-card"}`}
            >
              {option}
              {tone === option && (
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 8.4l3.1 3.1L13 4.6" />
                </svg>
              )}
            </button>
          ))}
        </div>
        <div className="flex justify-end mt-[16px]">
          <button type="button" onClick={() => setCustomizeOpen(false)} className="h-[32px] px-[14px] rounded-[8px] bg-ink text-white text-[13.5px] hover:bg-hover-dark active:bg-hover-dark">Save</button>
        </div>
      </Dialog>

      {listOpen && <WorkflowListDialog onClose={() => setListOpen(false)} />}
    </>
  );
}
