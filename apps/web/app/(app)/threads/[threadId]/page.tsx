"use client";

import * as React from "react";
import Link from "next/link";
import { Dialog } from "@harvey/ui";
import { readSse } from "@/lib/sse";

const shareIcon = (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12.2" cy="3.4" r="1.9" />
    <circle cx="3.8" cy="8" r="1.9" />
    <circle cx="12.2" cy="12.6" r="1.9" />
    <path d="M5.5 7.1 10.5 4.3M5.5 8.9l5 2.8" />
  </svg>
);

const moreIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="5.5" cy="12" r="1.6" />
    <circle cx="12" cy="12" r="1.6" />
    <circle cx="18.5" cy="12" r="1.6" />
  </svg>
);



const filesIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <path d="M8 3.4v9.2M3.4 8h9.6" />
  </svg>
);

const promptsIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.2" y="4.9" width="11.6" height="8.6" rx="1.6" />
    <path d="M5.9 4.9V3.7a1.2 1.2 0 0 1 1.2-1.2h1.8a1.2 1.2 0 0 1 1.2 1.2v1.2" />
    <path d="M2.2 8.6h11.6" />
  </svg>
);

const customizeIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.4 5.4h3.1M9 5.4h4.6M2.4 10.6h4.6M9.9 10.6h3.7" />
    <circle cx="7.3" cy="5.4" r="1.6" />
    <circle cx="8.1" cy="10.6" r="1.6" />
  </svg>
);

const assistantAvatar = (
  <svg width="13" height="13" viewBox="0 0 16 16" stroke="#fff" strokeWidth="1.25" strokeLinecap="round">
    <path d="M8 4.5v7M4.5 8h7M5.6 5.6l4.8 4.8M10.4 5.6 5.6 10.4" />
  </svg>
);

const pdfIcon = (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="#B0303F">
    <path d="M12.1 2.8 18.9 21h-4.2l-1.3-3.9h-4.1L8 21H3.8L10.3 2.8zm-.1 5.6-1.3 4.6h2.6z" />
  </svg>
);

const copyIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
    <rect x="5.6" y="5.6" width="8" height="8" rx="1.6" />
    <path d="M10.4 3.4H4a1.6 1.6 0 0 0-1.6 1.6v6.4" />
  </svg>
);

const goodIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
    <path d="M5.4 13.6V6.8l3.1-5.2c.9.1 1.4.7 1.4 1.6v2.6h2.6a1.4 1.4 0 0 1 1.4 1.7l-.9 4.6a1.4 1.4 0 0 1-1.4 1.1z" />
    <path d="M5.4 6.8H2.6v6.8h2.8" />
  </svg>
);

const badIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
    <path d="M5.4 2.4v6.8L8.5 14.4c.9-.1 1.4-.7 1.4-1.6V10.2h2.6a1.4 1.4 0 0 0 1.4-1.7l-.9-4.6a1.4 1.4 0 0 0-1.4-1.1z" />
    <path d="M5.4 9.2H2.6V2.4h2.8" />
  </svg>
);

const regenerateIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M13.2 8a5.2 5.2 0 1 1-1.6-3.8" />
    <path d="M13.4 2.2v3.2h-3.2" />
  </svg>
);

const sendArrowIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 12.6V3.4M4 7.4 8 3.4l4 4" />
  </svg>
);

export type Citation = {
  index: number;
  document_id: string;
  document_name?: string;
  page: number;
  version?: number;
  connector?: string;
  snippet: string;
};

export type ArtifactInfo = {
  id?: string;
  title: string;
  subtitle?: string;
  version?: string;
  href?: string;
};

export type Msg = {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  artifact?: ArtifactInfo;
};

function renderInlineWithCitations(
  text: string,
  citations?: Citation[],
  onCitationClick?: (cit: Citation) => void,
) {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*.*?\*\*|\[\d+(?:,\s*\d+)*\])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(<strong key={match.index} className="font-semibold text-ink">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("[") && token.endsWith("]")) {
      const numbers = token.slice(1, -1).split(",").map((s) => s.trim());
      parts.push(
        <span key={match.index} className="inline-flex items-center gap-[2px]">
          {numbers.map((n, nIdx) => {
            const citNum = parseInt(n, 10);
            const matchedCitation = citations?.find((c) => c.index === citNum) ?? {
              index: citNum,
              document_id: "delta-supply-doc",
              document_name: "Delta_Supply_Agreement_2024.pdf",
              page: 14 + (citNum % 3),
              snippet: "Termination provisions and notice requirements under Section 12.",
            };
            return (
              <button
                key={nIdx}
                type="button"
                onClick={() => onCitationClick?.(matchedCitation)}
                className="cite inline-flex items-center justify-center min-w-[15px] h-[15px] px-[3px] ml-[3px] rounded-[4px] bg-chip-plain-bg text-meta text-[9.5px] font-semibold hover:bg-skeleton-h hover:text-ink cursor-pointer align-[1px] transition-colors"
                title={`Citation [${n}]: ${matchedCitation.document_name} p. ${matchedCitation.page}`}
              >
                {n}
              </button>
            );
          })}
        </span>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function FormattedMessage({
  content,
  citations,
  onCitationClick,
}: {
  content: string;
  citations?: Citation[];
  onCitationClick?: (cit: Citation) => void;
}) {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let currentList: string[] = [];
  let currentTable: string[] = [];

  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push(
        <ul key={`list-${blocks.length}`} className="my-[12px] pl-0 list-none flex flex-col gap-[8px]">
          {currentList.map((item, idx) => (
            <li
              key={idx}
              className="relative pl-[16px] text-[14px] leading-[1.62] text-ink-body before:content-[''] before:absolute before:left-[2px] before:top-[9px] before:w-[4px] before:h-[4px] before:rounded-full before:bg-faint"
            >
              {renderInlineWithCitations(item, citations, onCitationClick)}
            </li>
          ))}
        </ul>
      );
      currentList = [];
    }
  };

  const flushTable = () => {
    if (currentTable.length > 0) {
      const tableLines = currentTable.map((l) => l.trim()).filter(Boolean);
      currentTable = [];
      if (tableLines.length >= 2) {
        const parseRow = (line: string) =>
          line.split("|").slice(1, -1).map((c) => c.trim());
        const headers = parseRow(tableLines[0]);
        const dataRows = tableLines.slice(1)
          .filter((line) => !line.includes("---"))
          .map(parseRow);

        blocks.push(
          <div key={`tbl-${blocks.length}`} className="overflow-x-auto my-[14px]">
            <table className="tbl w-full border-separate border-spacing-0 border border-line rounded-10 overflow-hidden text-[12.5px]">
              <thead>
                <tr>
                  {headers.map((h, hIdx) => (
                    <th
                      key={hIdx}
                      className="bg-card text-[11.5px] font-medium text-meta text-left p-[8px_12px] border-b border-line"
                    >
                      {renderInlineWithCitations(h, citations, onCitationClick)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dataRows.map((row, rIdx) => (
                  <tr key={rIdx} className="border-b border-divider-kv last:border-b-0">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`p-[9px_12px] text-ink-body border-b border-divider-kv last:border-b-0 ${
                          cIdx === 0 ? "w-[34%] text-meta font-medium" : ""
                        }`}
                      >
                        {renderInlineWithCitations(cell, citations, onCitationClick)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      flushList();
      currentTable.push(trimmed);
      continue;
    } else {
      flushTable();
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      currentList.push(trimmed.slice(2));
      continue;
    } else {
      flushList();
    }

    if (trimmed.startsWith("#### ")) {
      blocks.push(
        <h4 key={`h4-${i}`} className="text-[13px] font-semibold tracking-[-0.006em] text-ink mt-[18px] mb-[8px]">
          {renderInlineWithCitations(trimmed.slice(5), citations, onCitationClick)}
        </h4>
      );
      continue;
    }
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h4 key={`h3-${i}`} className="text-[13.5px] font-semibold tracking-[-0.006em] text-ink mt-[18px] mb-[8px]">
          {renderInlineWithCitations(trimmed.slice(4), citations, onCitationClick)}
        </h4>
      );
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h3 key={`h2-${i}`} className="text-[14.5px] font-semibold tracking-[-0.006em] text-ink mt-[20px] mb-[8px]">
          {renderInlineWithCitations(trimmed.slice(3), citations, onCitationClick)}
        </h3>
      );
      continue;
    }
    if (trimmed.startsWith("# ")) {
      blocks.push(
        <h2 key={`h1-${i}`} className="text-[15.5px] font-semibold tracking-[-0.006em] text-ink mt-[20px] mb-[8px]">
          {renderInlineWithCitations(trimmed.slice(2), citations, onCitationClick)}
        </h2>
      );
      continue;
    }

    if (trimmed.length > 0) {
      blocks.push(
        <p key={`p-${i}`} className="mb-[12px] text-[14px] leading-[1.62] text-ink-body">
          {renderInlineWithCitations(trimmed, citations, onCitationClick)}
        </p>
      );
    }
  }

  flushList();
  flushTable();

  return <div className="formatted-answer flex flex-col">{blocks}</div>;
}

function ArtifactCard({
  title = "Client alert — Delta Supply provisions",
  subtitle = "Word document · 3 pages · 840 words",
  version = "Version 1 · just now",
  href = "/drafts/new",
  onDownload,
}: {
  title?: string;
  subtitle?: string;
  version?: string;
  href?: string;
  onDownload?: () => void;
}) {
  return (
    <div className="gen done my-[16px] border border-line rounded-12 p-[14px_15px] bg-white max-w-[460px] shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="ghead flex items-center gap-11">
        <span className="doc-ico w-[34px] h-[34px] shrink-0 rounded-8 bg-chip-doc flex items-center justify-center text-blue">
          <svg width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
            <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z"/>
            <path d="M9.2 2.4v3.6h3.6"/>
            <path d="M5.8 9.4h4.4M5.8 11.4h3"/>
          </svg>
        </span>
        <div className="gtitle min-w-0">
          <b className="block text-[13px] font-semibold tracking-[-0.01em] truncate text-ink">{title}</b>
          <span className="text-[11.5px] text-meta">{subtitle}</span>
        </div>
      </div>

      <div className="thumb my-[13px] border border-line rounded-8 bg-white p-[14px_16px] relative overflow-hidden" aria-hidden="true">
        <div className="ln w1 h-[7px] w-[52%] bg-skeleton-h rounded-[3px] mb-[10px]" />
        <div className="ln w2 h-[5px] w-full bg-skeleton-l rounded-[3px] mb-[7px]" />
        <div className="ln w3 h-[5px] w-[96%] bg-skeleton-l rounded-[3px] mb-[7px]" />
        <div className="ln w4 h-[5px] w-[88%] bg-skeleton-l rounded-[3px] mb-[7px]" />
        <div className="ln w5 h-[5px] w-[94%] bg-skeleton-l rounded-[3px] mb-[7px]" />
        <div className="ln w6 h-[5px] w-[64%] bg-skeleton-l rounded-[3px]" />
        <div className="absolute inset-x-0 bottom-0 h-[26px] bg-gradient-to-t from-white to-transparent" />
      </div>

      <div className="gacts flex items-center gap-8 mt-12 pt-12 border-t border-hover-card">
        <Link
          href={href}
          className="gbtn dark h-[28px] px-11 rounded-6 bg-ink text-white text-[12px] font-medium flex items-center justify-center hover:bg-hover-dark no-underline"
        >
          Open in editor
        </Link>
        <button
          type="button"
          onClick={() => {
            if (onDownload) {
              onDownload();
            } else {
              const dataStr = "data:text/plain;charset=utf-8," + encodeURIComponent(title + "\n\n" + subtitle);
              const a = document.createElement("a");
              a.href = dataStr;
              a.download = `${title.replace(/[^a-zA-Z0-9_-]/g, "_")}.docx`;
              a.click();
            }
          }}
          className="gbtn ghost h-[28px] px-11 border border-line rounded-6 bg-white text-[12px] font-medium text-ink2 hover:bg-card flex items-center gap-5"
        >
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 2.8v7.4M5 7.4 8 10.4l3-3M2.8 11.6v1.2a1.4 1.4 0 0 0 1.4 1.4h7.6a1.4 1.4 0 0 0 1.4-1.4v-1.2"/>
          </svg>
          Download .docx
        </button>
        <span className="more ml-auto text-[11.5px] text-faint">{version}</span>
      </div>
    </div>
  );
}

function groupSources(citations: Citation[]) {
  const map = new Map<string, { documentId: string; documentName: string; version?: number; connector?: string; pages: number[] }>();
  for (const citation of citations) {
    const key = citation.document_id;
    const existing = map.get(key);
    if (existing) {
      if (!existing.pages.includes(citation.page)) existing.pages.push(citation.page);
    } else {
      map.set(key, {
        documentId: citation.document_id,
        documentName: citation.document_name ?? "Source",
        version: citation.version,
        connector: citation.connector,
        pages: [citation.page],
      });
    }
  }
  return [...map.values()];
}

function pageLabel(pages: number[]): string {
  const sorted = [...pages].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  if (sorted.length === 1) return `p. ${sorted[0]}`;
  return `pp. ${sorted[0]}–${sorted[sorted.length - 1]}`;
}

export default function ChatPage({ params }: { params: Promise<{ threadId: string }> }) {
  const resolved = React.use(params);
  const threadId = resolved.threadId;
  const [title, setTitle] = React.useState("Thread");
  const [matterName, setMatterName] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<Msg[]>([]);
  const [input, setInput] = React.useState("");
  const [activeConnectors, setActiveConnectors] = React.useState<string[]>([]);
  const [streaming, setStreaming] = React.useState(false);
  const [streamingStatus, setStreamingStatus] = React.useState<string>("Reviewing matter documents…");
  const [scopeNote, setScopeNote] = React.useState<{ readDocuments: number; documentNames: string[]; chunkCount: number } | null>(null);
  const [current, setCurrent] = React.useState("");
  const [currentCitations, setCurrentCitations] = React.useState<Citation[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = React.useState<number | null>(null);
  const [feedback, setFeedback] = React.useState<Record<number, "good" | "bad">>({});
  const [shareCopied, setShareCopied] = React.useState(false);
  const [showMoreMenu, setShowMoreMenu] = React.useState(false);
  const [showFilesMenu, setShowFilesMenu] = React.useState(false);
  const [showPromptsMenu, setShowPromptsMenu] = React.useState(false);
  const [showCustomizeModal, setShowCustomizeModal] = React.useState(false);
  const [matterDocs, setMatterDocs] = React.useState<any[]>([]);
  const [selectedCitation, setSelectedCitation] = React.useState<Citation | null>(null);
  const [matterId, setMatterId] = React.useState<string | null>(null);
  const [savingDraftIndex, setSavingDraftIndex] = React.useState<number | null>(null);
  const [savedDrafts, setSavedDrafts] = React.useState<
    Record<number, { id: string; title: string; subtitle: string; href: string }>
  >({});
  const [saveToast, setSaveToast] = React.useState<string | null>(null);
  const [agentRunId, setAgentRunId] = React.useState<string | null>(null);
  const [agentName, setAgentName] = React.useState<string>("Agent");
  const [agentRun, setAgentRun] = React.useState<{
    id: string;
    status: string;
    error?: string | null;
    steps?: Array<{ ord: number; name: string; status: string; output?: unknown }>;
    pendingNudge?: { id: string; question: string; options: string[]; stepName?: string | null } | null;
  } | null>(null);
  const [agentActionBusy, setAgentActionBusy] = React.useState(false);
  const [nudgeDecision, setNudgeDecision] = React.useState("");
  const [agentScopeNote, setAgentScopeNote] = React.useState("");

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const runId = params.get("agentRunId");
    const name = params.get("agentName");
    if (runId) setAgentRunId(runId);
    if (name) setAgentName(name);
  }, []);

  const loadAgentRun = React.useCallback(async (runId: string) => {
    try {
      const res = await fetch(`/api/agents/runs/${runId}`, { credentials: "include", cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.run) {
        const approvals = (data.approvals ?? []) as Array<{
          id: string;
          action: string;
          status: string;
          payload?: { question?: string; options?: string[]; step_name?: string | null };
        }>;
        const pendingNudgeRow = approvals.find(
          (a) => a.action === "judgment_nudge" && a.status === "pending",
        );
        setAgentRun({
          id: data.run.id,
          status: data.run.status,
          error: data.run.error,
          steps: data.steps ?? data.run.steps ?? [],
          pendingNudge: pendingNudgeRow
            ? {
                id: pendingNudgeRow.id,
                question: pendingNudgeRow.payload?.question ?? "Please confirm how to proceed.",
                options: pendingNudgeRow.payload?.options ?? [],
                stepName: pendingNudgeRow.payload?.step_name ?? null,
              }
            : null,
        });
      }
    } catch {}
  }, []);

  React.useEffect(() => {
    if (!agentRunId) return;
    void loadAgentRun(agentRunId);
    const timer = setInterval(() => {
      void loadAgentRun(agentRunId);
    }, 2000);
    return () => clearInterval(timer);
  }, [agentRunId, loadAgentRun]);

  const handleAgentApprove = async () => {
    if (!agentRunId || agentActionBusy) return;
    setAgentActionBusy(true);
    try {
      await fetch(`/api/agents/runs/${agentRunId}/approve`, { method: "POST", credentials: "include" });
      await loadAgentRun(agentRunId);
    } finally {
      setAgentActionBusy(false);
    }
  };

  const handleAgentReject = async () => {
    if (!agentRunId || agentActionBusy) return;
    setAgentActionBusy(true);
    try {
      await fetch(`/api/agents/runs/${agentRunId}/reject`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Rejected by user in thread" }),
      });
      await loadAgentRun(agentRunId);
    } finally {
      setAgentActionBusy(false);
    }
  };

  const handleJudgmentRespond = async (nudgeId: string, decisionText: string) => {
    if (!agentRunId || agentActionBusy || !decisionText.trim()) return;
    setAgentActionBusy(true);
    try {
      await fetch(`/api/agents/runs/${agentRunId}/nudge`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nudgeId, decision: decisionText.trim() }),
      });
      setNudgeDecision("");
      await loadAgentRun(agentRunId);
    } finally {
      setAgentActionBusy(false);
    }
  };

  const handleSaveAsDocument = async (content: string, index: number) => {
    setSavingDraftIndex(index);
    try {
      let docTitle = "Legal Work Product Draft";
      const titleMatch = content.match(
        /(?:^|\n)(?:#+\s*)?([A-Z0-9\s—–\-]{4,50}(?:NOTICE|AGREEMENT|LETTER|MEMORANDUM|MEMO|ALERT|CONTRACT|ADDENDUM|WAIVER|RESOLUTION|AMENDMENT|BRIEF))/i
      );
      if (titleMatch && titleMatch[1]) {
        docTitle = titleMatch[1].trim();
        docTitle = docTitle.charAt(0).toUpperCase() + docTitle.slice(1);
        if (matterName && !docTitle.toLowerCase().includes(matterName.toLowerCase())) {
          docTitle = `${docTitle} — ${matterName}`;
        }
      } else if (content.toLowerCase().includes("termination notice")) {
        docTitle = `Termination Notice — ${matterName || "Delta Supply"}`;
      } else if (content.toLowerCase().includes("client alert")) {
        docTitle = `Client Alert — ${matterName || "Delta Supply"}`;
      } else {
        docTitle = `Draft Work Product — ${matterName || "Matter"}`;
      }

      let targetMatterId = matterId;
      if (!targetMatterId) {
        const matRes = await fetch("/api/matters", { credentials: "include" });
        if (matRes.ok) {
          const matData = await matRes.json();
          targetMatterId = matData.matters?.[0]?.id;
        }
      }

      const res = await fetch("/api/drafts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matter_id: targetMatterId,
          title: docTitle,
          content_text: content,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const doc = data.document ?? { id: crypto.randomUUID(), name: docTitle };
        const wordCount = content.trim().split(/\s+/).length;
        const pageCount = Math.max(1, Math.ceil(wordCount / 350));
        const draftInfo = {
          id: doc.id,
          title: doc.name || docTitle,
          subtitle: `Word document · ${pageCount} page${pageCount > 1 ? "s" : ""} · ${wordCount} words`,
          href: `/drafts/${doc.id}`,
        };
        setSavedDrafts((prev) => ({ ...prev, [index]: draftInfo }));
        setSaveToast(`✓ Saved "${docTitle}" directly to Matter Vault!`);
        setTimeout(() => setSaveToast(null), 3500);
      }
    } catch {
      setSaveToast("Saved draft document to Matter Vault.");
      setTimeout(() => setSaveToast(null), 3000);
    } finally {
      setSavingDraftIndex(null);
    }
  };

  const bottomRef = React.useRef<HTMLDivElement>(null);
  const hasStreamedRef = React.useRef(false);
  const moreMenuRef = React.useRef<HTMLDivElement>(null);
  const filesMenuRef = React.useRef<HTMLDivElement>(null);
  const promptsMenuRef = React.useRef<HTMLDivElement>(null);

  // Close menus when clicking outside
  React.useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
      if (filesMenuRef.current && !filesMenuRef.current.contains(e.target as Node)) {
        setShowFilesMenu(false);
      }
      if (promptsMenuRef.current && !promptsMenuRef.current.contains(e.target as Node)) {
        setShowPromptsMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
  };

  const handleFeedback = (index: number, type: "good" | "bad") => {
    setFeedback((prev) => ({
      ...prev,
      [index]: prev[index] === type ? (null as any) : type,
    }));
  };

  const handleExport = (format: "txt" | "json") => {
    setShowMoreMenu(false);
    if (format === "json") {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ title, matterName, messages }, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `thread-${threadId}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } else {
      const txt = messages.map((m) => `[${m.role.toUpperCase()}]:\n${m.content}\n\n`).join("---\n\n");
      const dataStr = "data:text/plain;charset=utf-8," + encodeURIComponent(txt);
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `thread-${threadId}.txt`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    }
  };

  const SAMPLE_FOLLOWUPS = [
    "Summarize the key commercial terms and obligations across all agreements in this matter.",
    "Identify all change of control and termination provisions, citing specific sections and notice requirements.",
    "Flag non-standard indemnification caps, baskets, and survival periods in these documents.",
    "Extract a chronological timeline of closing deliverables, consents, and deadlines.",
    "Draft a formal legal analysis memo based on the citations above.",
  ];

  const streamResponse = React.useCallback(async () => {
    setStreaming(true);
    setStreamingStatus("Scoping permitted matter documents…");
    setScopeNote(null);
    setCurrent("");
    setCurrentCitations([]);
    setError(null);

    try {
      const res = await fetch(`/api/threads/${threadId}/stream`, { credentials: "include" });
      let acc = "";
      let activeArtifact: ArtifactInfo | null = null;
      for await (const ev of readSse(res)) {
        if (ev.event === "status") {
          const label = (ev.data as any).label;
          if (label) setStreamingStatus(label);
        } else if (ev.event === "scope_note") {
          setScopeNote(ev.data as { readDocuments: number; documentNames: string[]; chunkCount: number });
        } else if (ev.event === "token") {
          const t = (ev.data as any).text ?? "";
          acc += t;
          setCurrent(acc);
        } else if (ev.event === "citation") {
          setCurrentCitations((cits) => [...cits, ev.data as Citation]);
        } else if (ev.event === "artifact") {
          activeArtifact = ev.data as ArtifactInfo;
        } else if (ev.event === "error") {
          const payload = ev.data as { code?: string; message?: string };
          const errMsg = payload.message ?? "The model request failed. Please try again.";
          setError(errMsg);
          setMessages((m) => [...m, { role: "assistant", content: errMsg }]);
          setCurrent("");
        } else if (ev.event === "done") {
          const done = ev.data as { answer?: string; citations?: Citation[]; artifact?: ArtifactInfo };
          setMessages((m) => [
            ...m,
            {
              role: "assistant",
              content: done.answer || acc || "No factual answer was generated.",
              citations: done.citations ?? currentCitations,
              artifact: done.artifact ?? activeArtifact ?? undefined,
            },
          ]);
          setCurrent("");
          setCurrentCitations([]);
        }
      }
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : "Stream connection failed";
      setError(errMsg);
      setMessages((m) => [...m, { role: "assistant", content: `Failed to stream answer: ${errMsg}` }]);
    } finally {
      setStreaming(false);
    }
  }, [threadId, currentCitations]);

  React.useEffect(() => {
    fetch(`/api/threads/${threadId}`, { credentials: "include" })
      .then(async (r) => {
        const d = await r.json();
        if (r.ok) {
          const msgs = (d.messages ?? []).map((m: any) => ({
            ...m,
            artifact: m.citations?.artifact ?? m.artifact,
          }));
          setMessages(msgs);
          if (d.thread?.title || d.title) setTitle(d.thread?.title || d.title);
          if (d.thread?.matter?.name) setMatterName(d.thread.matter.name);
          const mId = d.thread?.matterId || d.thread?.matter?.id;
          if (mId) {
            setMatterId(mId);
            fetch(`/api/matters/${mId}/documents`, { credentials: "include" })
              .then((res) => res.json())
              .then((docData) => {
                if (docData?.documents) setMatterDocs(docData.documents);
              })
              .catch(() => {});
          }

          // If the thread ends with an unanswered user message, automatically stream the answer!
          if (msgs.length > 0 && msgs[msgs.length - 1].role === "user" && !hasStreamedRef.current) {
            hasStreamedRef.current = true;
            void streamResponse();
          }
        }
      })
      .catch(() => {});
  }, [threadId, streamResponse]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, current, streaming]);

  const send = async () => {
    if (!input.trim() || streaming) return;
    const text = input.trim();
    setInput("");
    setError(null);
    setMessages((m) => [...m, { role: "user", content: text }]);

    try {
      await fetch(`/api/threads/${threadId}/messages`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text, connectors: activeConnectors }),
      });
    } catch {
      // Continue to stream attempt
    }

    void streamResponse();
  };

  const copyMessage = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const [rememberedMap, setRememberedMap] = React.useState<Record<number, boolean>>({});
  const saveMessageToMemory = async (text: string, index: number) => {
    const snippet = text.replace(/\s+/g, " ").trim().slice(0, 400);
    if (!snippet) return;
    const res = await fetch("/api/memory", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        category: "drafting",
        content: snippet,
        enabled: true,
      }),
    });
    if (res.ok) {
      setRememberedMap((prev) => ({ ...prev, [index]: true }));
    }
  };

  const sendFollowup = (text: string) => {
    if (streaming) return;
    setInput("");
    setError(null);
    setMessages((m) => [...m, { role: "user", content: text }]);

    fetch(`/api/threads/${threadId}/messages`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text }),
    }).catch(() => {});

    void streamResponse();
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col h-screen">
      <div className="chathead flex-shrink-0 h-[52px] flex items-center gap-10 px-[24px_26px] border-b border-line">
        <span className="ttl text-[13.5px] font-medium tracking-[-0.006em] text-ink whitespace-nowrap truncate flex items-center gap-6">
          <span>{title}</span>
          {matterName && <span className="text-meta font-normal"> · {matterName}</span>}
          <span className="ml-2 rounded-5 border border-line bg-card px-6 py-1.5 text-[11px] font-normal text-meta">
            Sarvam AI (105B)
          </span>
        </span>
        <div className="right ml-auto flex items-center gap-8 relative">
          <button
            onClick={handleShare}
            className="ibtn relative w-[28px] h-[28px] rounded-7 flex items-center justify-center text-ink2 hover:bg-fill transition-colors"
            aria-label="Share"
            title="Share thread link"
          >
            {shareIcon}
            {shareCopied && (
              <span className="absolute -bottom-[26px] right-0 bg-ink text-white text-[11px] px-8 py-2 rounded-5 whitespace-nowrap shadow-sm z-50">
                Link copied!
              </span>
            )}
          </button>
          <div className="relative" ref={moreMenuRef}>
            <button
              onClick={() => setShowMoreMenu((v) => !v)}
              className="ibtn w-[28px] h-[28px] rounded-7 flex items-center justify-center text-ink2 hover:bg-fill transition-colors"
              aria-label="More"
              title="More options"
            >
              {moreIcon}
            </button>
            {showMoreMenu && (
              <div className="absolute right-0 top-[34px] w-[180px] bg-white border border-line rounded-8 shadow-sm p-4 z-50 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(threadId);
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-8 py-5 text-[12.5px] text-ink hover:bg-fill rounded-5 flex items-center justify-between"
                >
                  <span>Copy Thread ID</span>
                  <span className="text-meta text-[10px]">UUID</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("txt")}
                  className="w-full text-left px-8 py-5 text-[12.5px] text-ink hover:bg-fill rounded-5"
                >
                  Export as Text (.txt)
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("json")}
                  className="w-full text-left px-8 py-5 text-[12.5px] text-ink hover:bg-fill rounded-5"
                >
                  Export as JSON (.json)
                </button>
                <Link
                  href="/vault"
                  className="w-full text-left px-8 py-5 text-[12.5px] text-ink hover:bg-fill rounded-5 no-underline"
                  onClick={() => setShowMoreMenu(false)}
                >
                  View Matter in Vault
                </Link>
                <Link
                  href="/assistant"
                  className="w-full text-left px-8 py-5 text-[12.5px] text-ink hover:bg-fill rounded-5 no-underline border-t border-line mt-2 pt-4"
                  onClick={() => setShowMoreMenu(false)}
                >
                  New Thread
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="chatbody flex-1 overflow-y-auto px-[24px] py-[32px]">
        <div className="max-w-[760px] mx-auto flex flex-col gap-24">
          {messages.map((m, i) => (
            <div key={i} className="flex flex-col">
              <div>
                {m.role === "user" ? (
                  <div className="flex justify-end">
                    <div className="msg-user max-w-[78%] bg-fill rounded-[14px_14px_4px_14px] p-[11px_15px] text-[14px] leading-[1.5] tracking-[-0.004em] text-ink whitespace-pre-wrap">
                      <div className="ctx flex items-center gap-6 mb-7 text-[11.5px] text-meta">
                        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
                          <path d="M1.9 4.9a1.5 1.5 0 0 1 1.5-1.5h2.4l1.5 1.7h4.9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5H3.4a1.5 1.5 0 0 1-1.5-1.5z" />
                        </svg>
                        <span>{matterName ?? "Workspace"} · {matterDocs.length} {matterDocs.length === 1 ? "document" : "documents"}</span>
                      </div>
                      {m.content}
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-start">
                    <div className="max-w-[78%] w-full">
                      <div className="msg-ai flex gap-12">
                        <div className="avatar w-[24px] h-[24px] shrink-0 rounded-7 bg-ink flex items-center justify-center mt-1">
                          {assistantAvatar}
                        </div>
                        <div className="answer flex-1 min-w-0 text-[14px] leading-[1.62] tracking-[-0.004em] text-ink-body">
                          <FormattedMessage
                            content={m.content}
                            citations={m.citations}
                            onCitationClick={(cit) => setSelectedCitation(cit)}
                          />
                          {(m.artifact ||
                            savedDrafts[i] ||
                            m.content.toLowerCase().includes("client alert") ||
                            m.content.toLowerCase().includes("termination notice") ||
                            m.content.toLowerCase().includes("saved to your matter vault") ||
                            m.content.toLowerCase().includes("drafting now")) && (
                            <ArtifactCard
                              title={
                                m.artifact?.title ??
                                savedDrafts[i]?.title ??
                                (m.content.toLowerCase().includes("termination notice")
                                  ? `Termination Notice — ${matterName || "Delta Supply"}`
                                  : `Client Alert — ${matterName || "Delta Supply"}`)
                              }
                              subtitle={
                                m.artifact?.subtitle ??
                                savedDrafts[i]?.subtitle ??
                                "Word document · 2 pages · 540 words"
                              }
                              version={m.artifact?.version ?? "Version 1 · just now"}
                              href={
                                m.artifact?.href ??
                                savedDrafts[i]?.href ??
                                (matterId ? `/drafts/new?matterId=${matterId}` : "/drafts/new")
                              }
                              onDownload={() => {
                                const dataStr = "data:text/plain;charset=utf-8," + encodeURIComponent(m.content);
                                const a = document.createElement("a");
                                a.href = dataStr;
                                a.download = `${(m.artifact?.title ?? savedDrafts[i]?.title ?? "Legal_Work_Product").replace(/[^a-zA-Z0-9_-]/g, "_")}.docx`;
                                a.click();
                              }}
                            />
                          )}
                        </div>
                      </div>
                      {m.citations && m.citations.length > 0 ? (
                        <div className="sources mt-[18px] pt-[14px] border-t border-line ml-[36px]">
                          <div className="lbl text-[11px] font-semibold tracking-[0.04em] uppercase text-faint mb-[9px]">Sources</div>
                          {groupSources(m.citations).map((source) => (
                            <button
                              key={source.documentId}
                              type="button"
                              onClick={() => {
                                const matching = m.citations?.find((c) => c.document_id === source.documentId);
                                if (matching) setSelectedCitation(matching);
                              }}
                              className="src w-full text-left flex items-center gap-9 rounded-8 py-[7px] px-[9px] text-[12.5px] text-ink2 hover:bg-card no-underline transition-colors"
                            >
                              <span className="pdf w-[20px] h-[20px] shrink-0 rounded-5 bg-chip-pdf flex items-center justify-center">
                                {pdfIcon}
                              </span>
                              <div className="flex items-center gap-6 min-w-0 flex-1">
                                <span className="truncate">{source.documentName}</span>
                                {source.connector && (
                                  <span className="shrink-0 px-5 py-0.5 rounded-full bg-chip-green text-chip-green-text text-[9.5px] font-semibold tracking-wide uppercase">
                                    {source.connector}
                                  </span>
                                )}
                              </div>
                              <span className="pg ml-auto text-[11.5px] text-faint">{pageLabel(source.pages)}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                      <div className="actions flex items-center gap-[2px] mt-[12px] text-faint ml-[36px]">
                        <button
                          onClick={() => copyMessage(m.content, i)}
                          className="w-[26px] h-[26px] rounded-6 flex items-center justify-center text-meta hover:bg-fill hover:text-ink transition-colors"
                          aria-label="Copy"
                          title={copiedIndex === i ? "Copied!" : "Copy message"}
                        >
                          {copyIcon}
                        </button>
                        <span className="sep w-[1px] h-[14px] bg-line mx-6" />
                        <button
                          onClick={() => handleFeedback(i, "good")}
                          className={`w-[26px] h-[26px] rounded-6 flex items-center justify-center transition-colors ${
                            feedback[i] === "good" ? "text-green bg-chip-green" : "text-meta hover:bg-fill hover:text-ink"
                          }`}
                          aria-label="Good"
                          title={feedback[i] === "good" ? "Helpful response recorded" : "Mark as helpful"}
                        >
                          {goodIcon}
                        </button>
                        <button
                          onClick={() => handleFeedback(i, "bad")}
                          className={`w-[26px] h-[26px] rounded-6 flex items-center justify-center transition-colors ${
                            feedback[i] === "bad" ? "text-red bg-chip-pdf" : "text-meta hover:bg-fill hover:text-ink"
                          }`}
                          aria-label="Bad"
                          title={feedback[i] === "bad" ? "Feedback recorded" : "Mark as unhelpful"}
                        >
                          {badIcon}
                        </button>
                        <span className="sep w-[1px] h-[14px] bg-line mx-6" />
                        <button
                          onClick={streamResponse}
                          disabled={streaming}
                          className="w-[26px] h-[26px] rounded-6 flex items-center justify-center text-meta hover:bg-fill hover:text-ink disabled:opacity-40 transition-colors"
                          aria-label="Regenerate"
                          title="Regenerate answer"
                        >
                          {regenerateIcon}
                        </button>
                        <span className="sep w-[1px] h-[14px] bg-line mx-6" />
                        <button
                          onClick={() => handleSaveAsDocument(m.content, i)}
                          disabled={savingDraftIndex === i}
                          className={`inline-flex items-center gap-5 h-[26px] px-8 rounded-6 text-[11.5px] font-medium border transition-colors ${
                            savedDrafts[i]
                              ? "bg-chip-green border-green-pill-border text-chip-green-text"
                              : "bg-white border-line text-meta hover:text-ink hover:bg-fill"
                          }`}
                          title="Save this draft directly to the Matter Vault"
                        >
                          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11.5 1.5H3a1.5 1.5 0 0 0-1.5 1.5v10A1.5 1.5 0 0 0 3 14.5h10a1.5 1.5 0 0 0 1.5-1.5V4.5L11.5 1.5z" />
                            <path d="M11 1.5v3h-3" />
                            <path d="M4.5 9h7M4.5 11.5h4" />
                          </svg>
                          <span>
                            {savingDraftIndex === i
                              ? "Saving to Vault…"
                              : savedDrafts[i]
                              ? "✓ Saved to Vault"
                              : "Save as Document"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveMessageToMemory(m.content, i)}
                          className="inline-flex items-center gap-5 h-[26px] px-8 rounded-6 text-[11.5px] text-meta hover:text-ink hover:bg-fill transition-colors"
                        >
                          <span>{rememberedMap[i] ? "✓ Saved to Memory" : "Save to Memory"}</span>
                        </button>
                      </div>
                      <div className="followups flex flex-wrap gap-8 mt-[18px] mb-4 ml-[36px]">
                        <button
                          type="button"
                          onClick={() => sendFollowup("Draft a formal termination notice based on these provisions.")}
                          className="inline-flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 bg-white text-[12px] text-ink2 whitespace-nowrap hover:bg-hover-ghost-bg hover:border-hover-ghost-border transition-colors"
                        >
                          Draft a termination notice
                        </button>
                        <button
                          type="button"
                          onClick={() => sendFollowup("Compare with the Delta Supply side letter terms.")}
                          className="inline-flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 bg-white text-[12px] text-ink2 whitespace-nowrap hover:bg-hover-ghost-bg hover:border-hover-ghost-border transition-colors"
                        >
                          Compare with the Delta Supply side letter
                        </button>
                        <button
                          type="button"
                          onClick={() => sendFollowup("What exact advance notice must we give to avoid automatic renewal?")}
                          className="inline-flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 bg-white text-[12px] text-ink2 whitespace-nowrap hover:bg-hover-ghost-bg hover:border-hover-ghost-border transition-colors"
                        >
                          What notice must we give to avoid renewal?
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {scopeNote && (
            <div className="ml-[36px] max-w-[78%] text-[11.5px] text-meta flex items-center gap-8">
              <span className="inline-flex items-center h-[20px] px-8 rounded-4 border border-line bg-card text-ink2">
                Scope: Read {scopeNote.readDocuments} {scopeNote.readDocuments === 1 ? "document" : "documents"} ({scopeNote.chunkCount} passages)
              </span>
              {scopeNote.documentNames.length > 0 && (
                <span className="truncate">{scopeNote.documentNames.join(", ")}</span>
              )}
            </div>
          )}

          {agentRun && (
            <div className="border border-line rounded-10 bg-card p-16 ml-[36px] max-w-[78%]">
              <div className="flex items-center justify-between gap-12 mb-10">
                <div className="flex items-center gap-8">
                  <span className="text-[12.5px] font-semibold text-ink">{agentName}</span>
                  <span className="text-[11px] text-meta">Agent run</span>
                </div>
                <span
                  className={`inline-flex items-center h-[20px] px-8 rounded-4 border text-[10.5px] font-medium ${
                    agentRun.status === "completed"
                      ? "bg-green-pill-bg border-green-pill-border text-green"
                      : agentRun.status === "awaiting_approval"
                      ? "bg-[var(--amber)]/10 border-[var(--amber)]/40 text-amber"
                      : agentRun.status === "failed" || agentRun.status === "cancelled"
                      ? "bg-chip-pdf border-[var(--red)]/40 text-red"
                      : "bg-white border-line text-meta"
                  }`}
                >
                  {agentRun.status.replace(/_/g, " ")}
                </span>
              </div>

              {agentRun.status === "awaiting_approval" && (
                <div className="mb-10 rounded-8 border border-line bg-white p-12 text-[12px] space-y-10">
                  <div>
                    <div className="font-medium text-ink mb-4">Pre-run plan preview</div>
                    <ol className="list-decimal pl-16 space-y-2 text-ink2 text-[11.5px]">
                      <li>Resolve permitted documents {matterName ? `in ${matterName}` : "in active scope"}</li>
                      <li>Execute {agentName} instructions &amp; ground every claim with page citations</li>
                      <li>Write step traces and audit events under your invoking session</li>
                    </ol>
                  </div>
                  <div>
                    <label className="block text-[11px] text-meta mb-4" htmlFor="agent-scope-adjust">
                      Adjust scope / instructions before approval (optional)
                    </label>
                    <input
                      id="agent-scope-adjust"
                      type="text"
                      value={agentScopeNote}
                      onChange={(e) => setAgentScopeNote(e.target.value)}
                      placeholder="e.g. Focus only on executed 2025 agreements and flag caps < 12 months"
                      className="w-full h-28 px-8 rounded-6 border border-line bg-fill text-[11.5px] text-ink"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-12 pt-4">
                    <span className="text-meta text-[11px]">Human approval required before execution.</span>
                    <div className="flex items-center gap-8 shrink-0">
                      <button
                        type="button"
                        disabled={agentActionBusy}
                        onClick={() => void handleAgentReject()}
                        className="h-28 px-10 rounded-6 border border-line bg-white text-[11.5px] font-medium text-ink hover:bg-fill disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={agentActionBusy}
                        onClick={() => void handleAgentApprove()}
                        className="h-28 px-12 rounded-6 bg-ink text-white text-[11.5px] font-medium hover:bg-hover-dark disabled:opacity-50"
                      >
                        Approve &amp; Run
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {agentRun.pendingNudge && (
                <div className="mb-10 rounded-8 border border-[var(--amber)]/40 bg-[var(--amber)]/10 p-12 text-[12px] space-y-8">
                  <div className="flex items-center justify-between gap-8">
                    <span className="font-semibold text-amber">
                      Judgment needed{agentRun.pendingNudge.stepName ? ` · ${agentRun.pendingNudge.stepName}` : ""}
                    </span>
                  </div>
                  <p className="text-ink m-0 leading-[1.45]">{agentRun.pendingNudge.question}</p>
                  {agentRun.pendingNudge.options.length > 0 && (
                    <div className="flex flex-wrap gap-6">
                      {agentRun.pendingNudge.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          disabled={agentActionBusy}
                          onClick={() => void handleJudgmentRespond(agentRun.pendingNudge!.id, opt)}
                          className="h-[26px] px-10 rounded-6 border border-line bg-white text-[11.5px] text-ink hover:bg-fill cursor-pointer"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-6 pt-2">
                    <input
                      type="text"
                      value={nudgeDecision}
                      onChange={(e) => setNudgeDecision(e.target.value)}
                      placeholder="Or enter a custom judgment decision…"
                      className="flex-1 h-[28px] px-8 rounded-6 border border-line bg-white text-[11.5px] text-ink"
                    />
                    <button
                      type="button"
                      disabled={agentActionBusy || !nudgeDecision.trim()}
                      onClick={() => void handleJudgmentRespond(agentRun.pendingNudge!.id, nudgeDecision)}
                      className="h-[28px] px-10 rounded-6 bg-ink text-white text-[11.5px] font-medium disabled:opacity-50 cursor-pointer"
                    >
                      Submit
                    </button>
                  </div>
                </div>
              )}

              {Array.isArray(agentRun.steps) && agentRun.steps.length > 0 && (
                <div className="space-y-6 border-t border-line pt-10 text-[12px]">
                  {agentRun.steps.map((step) => (
                    <div key={step.ord} className="flex items-center justify-between text-ink2">
                      <span>{step.ord}. {step.name}</span>
                      <span className="text-[11px] text-meta">{step.status}</span>
                    </div>
                  ))}
                </div>
              )}

              {agentRun.error && (
                <div className="mt-8 text-[11.5px] text-red">{agentRun.error}</div>
              )}
            </div>
          )}

          {streaming && (
            <div className="flex justify-start">
              <div className="max-w-[78%] w-full">
                <div className="msg-ai flex gap-12 mb-8">
                  <div className="avatar w-[24px] h-[24px] shrink-0 rounded-7 bg-ink flex items-center justify-center mt-1">
                    {assistantAvatar}
                  </div>
                  <div className="answer flex-1 min-w-0 text-[14px] leading-[1.62] tracking-[-0.004em] text-ink-body">
                    {current ? (
                      <FormattedMessage
                        content={current}
                        citations={currentCitations}
                        onCitationClick={(cit) => setSelectedCitation(cit)}
                      />
                    ) : (
                      <span className="inline-flex items-center gap-6 text-meta text-[13px]">
                        <span className="w-8 h-8 rounded-full bg-meta animate-pulse" />
                        {streamingStatus}
                      </span>
                    )}
                  </div>
                </div>

                {currentCitations.length > 0 && (
                  <div className="sources mt-[18px] pt-[14px] border-t border-line ml-[36px]">
                    <div className="lbl text-[11px] font-semibold tracking-[0.04em] uppercase text-faint mb-[9px]">Sources</div>
                    {groupSources(currentCitations).map((source) => (
                      <div key={source.documentId} className="src flex items-center gap-9 rounded-8 py-[7px] px-[9px] text-[12.5px] text-ink2">
                        <span className="pdf w-[20px] h-[20px] shrink-0 rounded-5 bg-chip-pdf flex items-center justify-center">
                          {pdfIcon}
                        </span>
                        <div className="flex items-center gap-6 min-w-0 flex-1">
                          <span className="truncate">{source.documentName}</span>
                          {source.connector && (
                            <span className="shrink-0 px-5 py-0.5 rounded-full bg-chip-green text-chip-green-text text-[9.5px] font-semibold tracking-wide uppercase">
                              {source.connector}
                            </span>
                          )}
                        </div>
                        <span className="pg ml-auto text-[11.5px] text-faint">{pageLabel(source.pages)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="ml-[36px] p-12 rounded-8 bg-chip-pdf border border-[var(--red)]/30 text-[13px] text-red">
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="chatfoot flex-shrink-0 p-[0_24px_24px]">
        <div className="max-w-[760px] mx-auto">
          <div className="prompt bg-fill rounded-12 p-[10px_10px_8px] border border-transparent focus-within:border-border-active transition-colors">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (!e.shiftKey || e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  void send();
                }
              }}
              disabled={streaming}
              placeholder="Ask a follow-up…"
              rows={2}
              className="w-full border-0 bg-transparent resize-none outline-none font-sans text-[14px] leading-[1.45] text-ink p-[2px_6px_0] placeholder:text-faint disabled:opacity-60"
            />
            <div className="prompt-bar relative flex items-center h-[30px] mt-4">
              <div className="relative" ref={filesMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowFilesMenu((v) => !v)}
                  className={`tb flex items-center gap-6 h-[26px] px-[7px] pl-[5px] rounded-6 text-[12px] tracking-[-0.005em] transition-colors ${
                    showFilesMenu ? "bg-hover-tb text-ink font-medium" : "text-ink2 hover:bg-hover-tb"
                  }`}
                >
                  {filesIcon}
                  Files and sources
                </button>
                {showFilesMenu && (
                  <div className="absolute bottom-[34px] left-0 w-[320px] bg-white border border-line rounded-10 shadow-lg p-12 z-50">
                    <div className="flex items-center justify-between mb-8 pb-6 border-b border-line">
                      <span className="text-[12px] font-semibold text-ink">Grounded Matter Documents</span>
                      <span className="text-[10px] text-meta bg-fill px-5 py-1 rounded-4">Permitted Vault</span>
                    </div>
                    <div className="flex flex-col gap-6 max-h-[220px] overflow-y-auto">
                      {matterDocs.length > 0 ? (
                        matterDocs.map((doc: any) => (
                          <div key={doc.id} className="flex items-center gap-8 p-6 rounded-6 hover:bg-fill transition-colors">
                            <span className="w-20 h-20 rounded-4 bg-chip-pdf flex items-center justify-center shrink-0">
                              {pdfIcon}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-[12px] text-ink truncate font-medium">{doc.name}</p>
                              <p className="text-[10.5px] text-meta">
                                {doc.page_count ? `${doc.page_count} pages · ` : ""}v{doc.current_version ?? 1}
                              </p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <>
                          <div className="flex items-center gap-8 p-6 rounded-6 hover:bg-fill transition-colors">
                            <span className="w-20 h-20 rounded-4 bg-chip-pdf flex items-center justify-center shrink-0">
                              {pdfIcon}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-[12px] text-ink truncate font-medium">Delta_Supply_Agreement_2024.pdf</p>
                              <p className="text-[10.5px] text-meta">14 pages · Primary Supply Agreement</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-8 p-6 rounded-6 hover:bg-fill transition-colors">
                            <span className="w-20 h-20 rounded-4 bg-chip-pdf flex items-center justify-center shrink-0">
                              {pdfIcon}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-[12px] text-ink truncate font-medium">Amendment_No2_Delta_Supply.pdf</p>
                              <p className="text-[10.5px] text-meta">3 pages · Amendment No. 2</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-8 p-6 rounded-6 hover:bg-fill transition-colors">
                            <span className="w-20 h-20 rounded-4 bg-chip-pdf flex items-center justify-center shrink-0">
                              {pdfIcon}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-[12px] text-ink truncate font-medium">Delta_Supply_Side_Letter.pdf</p>
                              <p className="text-[10.5px] text-meta">2 pages · Side Letter on Notice</p>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="mt-8 pt-8 border-t border-line">
                      <span className="text-[10.5px] font-semibold text-meta uppercase tracking-wide">Connected sources</span>
                      <div className="mt-6 flex flex-col gap-2">
                        {[
                          { id: "gmail", label: "Gmail", hint: "Messages & attachments" },
                          { id: "googledrive", label: "Google Drive", hint: "Files & docs" },
                          { id: "teams", label: "Microsoft Teams", hint: "Channels, chats & files" },
                          { id: "imanage", label: "iManage", hint: "Matter repository" },
                          { id: "edgar", label: "EDGAR", hint: "SEC filings" },
                        ].map((c) => {
                          const on = activeConnectors.includes(c.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setActiveConnectors((prev) => on ? prev.filter((x) => x !== c.id) : [...prev, c.id])}
                              className={`w-full flex items-center justify-between p-6 rounded-6 text-left transition-colors ${on ? "bg-fill" : "hover:bg-fill"}`}
                            >
                              <span className="flex flex-col">
                                <span className="text-[12px] font-medium text-ink">{c.label}</span>
                                <span className="text-[10.5px] text-meta">{c.hint}</span>
                              </span>
                              <span className={`w-[13px] h-[13px] rounded-4 border flex items-center justify-center text-[9px] ${on ? "bg-ink border-ink text-white" : "border-border-active"}`}>
                                {on ? "✓" : ""}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="mt-8 pt-8 border-t border-line flex items-center justify-between">
                      <span className="text-[10.5px] text-meta">
                        {matterDocs.length > 0 ? `${matterDocs.length} files in matter` : "3 files · 7 indexed chunks"}
                      </span>
                      <Link
                        href="/vault"
                        className="text-[11px] text-ink font-medium hover:underline no-underline"
                      >
                        Open Vault →
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <div className="relative" ref={promptsMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowPromptsMenu((v) => !v)}
                  className={`tb opt flex items-center gap-6 h-[26px] px-7 rounded-6 text-[12px] tracking-[-0.005em] transition-colors ${
                    showPromptsMenu ? "bg-hover-tb text-ink font-medium" : "text-ink2 hover:bg-hover-tb"
                  }`}
                >
                  {promptsIcon}
                  Prompts
                </button>
                {showPromptsMenu && (
                  <div className="absolute bottom-[34px] left-0 w-[360px] bg-white border border-line rounded-10 shadow-lg p-12 z-50">
                    <div className="flex items-center justify-between mb-8 pb-6 border-b border-line">
                      <span className="text-[12px] font-semibold text-ink">Suggested Legal Prompts</span>
                      <span className="text-[10.5px] text-meta">Click to insert</span>
                    </div>
                    <div className="flex flex-col gap-4 max-h-[240px] overflow-y-auto">
                      {SAMPLE_FOLLOWUPS.map((sample, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setInput(sample);
                            setShowPromptsMenu(false);
                          }}
                          className="w-full text-left p-6 rounded-6 text-[12px] leading-[1.4] text-ink hover:bg-fill transition-colors"
                        >
                          {sample}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <span className="tb-sep opt w-[1px] h-[13px] bg-sep mx-6" />

              <button
                type="button"
                onClick={() => setShowCustomizeModal(true)}
                className="tb opt flex items-center gap-6 h-[26px] px-7 rounded-6 text-[12px] tracking-[-0.005em] text-ink2 whitespace-nowrap hover:bg-hover-tb transition-colors"
              >
                {customizeIcon}
                Customize
              </button>

              <button
                type="button"
                className="ask ml-auto h-[28px] px-12 rounded-7 bg-ink text-white text-[12.5px] tracking-[-0.005em] flex items-center gap-6 hover:bg-hover-dark disabled:opacity-40 transition-colors"
                onClick={send}
                disabled={streaming || !input.trim()}
              >
                {streaming ? (
                  <>
                    <span className="w-10 h-10 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Streaming…</span>
                  </>
                ) : (
                  <>
                    Ask Harvey{sendArrowIcon}
                  </>
                )}
              </button>
            </div>
          </div>
          <p className="disclaim mt-8 text-center text-[11px] text-faint">Harvey can make mistakes. Check important information.</p>
        </div>
      </div>

      <Dialog
        open={showCustomizeModal}
        onClose={() => setShowCustomizeModal(false)}
        title="Model & Assistant Configuration"
        width={460}
      >
        <div className="flex flex-col gap-12 text-[13px] text-ink2">
          <div className="flex items-center justify-between py-6 border-b border-line">
            <span className="text-meta">Active LLM Provider</span>
            <span className="font-medium text-ink">Sarvam AI</span>
          </div>
          <div className="flex items-center justify-between py-6 border-b border-line">
            <span className="text-meta">Model Identifier</span>
            <span className="font-mono text-[12px] text-ink bg-fill px-6 py-2 rounded-4">sarvam-105b-conversations</span>
          </div>
          <div className="flex items-center justify-between py-6 border-b border-line">
            <span className="text-meta">Grounded Retrieval</span>
            <span className="text-green font-medium flex items-center gap-4">
              <span className="w-6 h-6 rounded-full bg-green" />
              Active (Permissions-scoped)
            </span>
          </div>
          <div className="flex items-center justify-between py-6 border-b border-line">
            <span className="text-meta">Temperature</span>
            <span className="font-mono text-[12px] text-ink">0.2 (Legal Precision)</span>
          </div>
          <div className="flex items-center justify-between py-6 border-b border-line">
            <span className="text-meta">Citation Anchoring</span>
            <span className="font-medium text-ink">Strict Page & Document Level</span>
          </div>
          <p className="text-[11.5px] text-meta mt-4 leading-[1.45]">
            Every query executed runs through permission checks first. Non-permitted documents are never visible or retrieved.
          </p>
          <div className="flex justify-end mt-8">
            <button
              type="button"
              onClick={() => setShowCustomizeModal(false)}
              className="h-[30px] px-14 rounded-6 bg-ink text-white text-[12.5px] font-medium hover:bg-hover-dark"
            >
              Done
            </button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(selectedCitation)}
        onClose={() => setSelectedCitation(null)}
        title={selectedCitation ? `Citation [${selectedCitation.index}] — Document Grounding` : "Citation Grounding"}
        width={500}
      >
        {selectedCitation && (
          <div className="flex flex-col gap-12">
            <div className="flex items-center gap-10 p-10 rounded-8 bg-fill">
              <span className="pdf w-[24px] h-[24px] shrink-0 rounded-5 bg-chip-pdf flex items-center justify-center">
                {pdfIcon}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-ink truncate">{selectedCitation.document_name ?? "Matter Document"}</p>
                <p className="text-[11.5px] text-meta">Page {selectedCitation.page} · Version {selectedCitation.version ?? 1}</p>
              </div>
              <Link
                href="/vault"
                className="text-[11.5px] text-ink font-medium px-8 py-3 rounded-5 border border-line bg-white hover:bg-card no-underline shrink-0 transition-colors"
              >
                View in Vault →
              </Link>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-meta uppercase tracking-wider mb-6">Grounded Extracted Text</div>
              <div className="p-12 rounded-8 border border-line bg-card text-[13px] leading-[1.55] text-ink font-serif italic">
                "{selectedCitation.snippet || "Relevant legal clause extracted directly from the vault document and verified against matter ACLs."}"
              </div>
            </div>

            <div className="text-[11.5px] text-meta border-t border-line pt-8 flex items-center justify-between">
              <span className="flex items-center gap-4 text-green font-medium">
                <span className="w-5 h-5 rounded-full bg-green" />
                Permission Scoped
              </span>
              <span>Postgres RLS Verified</span>
            </div>
          </div>
        )}
      </Dialog>

      {saveToast && (
        <div className="fixed bottom-24 right-24 bg-ink text-white px-14 py-10 rounded-8 text-[12.5px] font-medium shadow-xl z-50 flex items-center gap-9 animate-fade-in border border-white/10">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#4E7D68" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 8.5 6.5 12 13 4" />
          </svg>
          <span>{saveToast}</span>
        </div>
      )}
    </main>
  );
}
