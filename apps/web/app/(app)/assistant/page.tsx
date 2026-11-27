"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog, Button } from "@harvey/ui";
import { useMatters, type Matter } from "@/lib/use-matters";

/* ---------- Exact SVGs from resourses/harvey-assistant.html ---------- */

// Context icons
const projectFolderIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1.9 4.9a1.5 1.5 0 0 1 1.5-1.5h2.4l1.5 1.7h4.9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5H3.4a1.5 1.5 0 0 1-1.5-1.5z" />
    <circle cx="11.6" cy="11" r="1.9" fill="#fff" />
  </svg>
);

const matterBriefcaseIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.2" y="4.9" width="11.6" height="8.6" rx="1.6" />
    <path d="M5.9 4.9V3.7a1.2 1.2 0 0 1 1.2-1.2h1.8a1.2 1.2 0 0 1 1.2 1.2v1.2" />
    <path d="M2.2 8.6h11.6" />
  </svg>
);

// Toolbar icons
const plusIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <path d="M8 3.4v9.2M3.4 8h9.2" />
  </svg>
);

const promptsIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <path d="M2.6 4.6h7.2M2.6 8h7.2M2.6 11.4h7.2" />
    <path d="M12.4 6.5v4.2M10.3 8.6h4.2" />
  </svg>
);

const customizeIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <path d="M2.4 5.4h3.1M9 5.4h4.6M2.4 10.6h4.6M9.9 10.6h3.7" />
    <circle cx="7.3" cy="5.4" r="1.55" />
    <circle cx="8.1" cy="10.6" r="1.55" />
  </svg>
);

const improveIcon = (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11.35 2.45a1.45 1.45 0 0 1 2.05 2.05l-7.5 7.5-3.05.9.9-3.05z" />
    <path d="M9.55 4.25 11.6 6.3" />
    <path d="M3.6 1.7l.46 1.26 1.26.46-1.26.46-.46 1.26-.46-1.26-1.26-.46 1.26-.46z" fill="currentColor" stroke="none" />
    <path d="M1.85 7.05v1.85M.92 7.97h1.85" />
    <path d="M9.85 12.5v2.1M8.8 13.55h2.1" />
  </svg>
);

// Quick buttons icons
const draftDocIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8.2 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V6.4z" />
    <path d="M9.6 11.2 12.9 7.9a1 1 0 0 0-1.4-1.4l-3.3 3.3-.4 1.8z" />
  </svg>
);

const reviewTableIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.3" y="2.6" width="11.4" height="10.8" rx="1.9" />
    <path d="M2.3 6.5h11.4M6.7 6.5v6.9" />
  </svg>
);

const agentBotIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.6" y="4.4" width="10.8" height="8.4" rx="2.6" />
    <path d="M8 4.4V2.4M5.2 8.4h.01M10.8 8.4h.01M6.2 11h3.6" />
  </svg>
);


// Connector chips icons
const imanageIcon = (
  <svg width="23" height="23" viewBox="0 0 20 20">
    <path d="M4.4 10.4c0-2.7 2.1-4.8 5.2-4.8 3 0 5.7 1.9 6.1 4.7.4 2.8-2.5 4.9-5.7 4.9s-5.6-2-5.6-4.8z" fill="#1B22D6" />
    <path d="M4.6 8.9c.7-1.9 2.5-3.1 4.5-3.3" stroke="#28CDF2" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    <path d="M8.3 12.2V9.1m0 0 1.6 2.1 1.6-2.1v3.1" stroke="#fff" strokeWidth="1.15" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const lexisnexisIcon = (
  <svg width="22" height="22" viewBox="0 0 20 20" role="img" aria-label="LexisNexis">
    <rect width="20" height="20" rx="4.2" fill="#D8232A" />
    <path d="M6.3 5.1h2.05v6.45h4.95v1.85H6.3z" fill="#fff" />
  </svg>
);

const webSearchIcon = (
  <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="#3B7EA1" strokeWidth="1.25">
    <circle cx="8" cy="8" r="5.6" />
    <path d="M2.5 8h11" />
    <path d="M8 2.4c2.9 3.4 2.9 7.8 0 11.2-2.9-3.4-2.9-7.8 0-11.2z" />
  </svg>
);

const edgarIcon = (
  <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="#3B7EA1" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.2 6.2 8 3l5.8 3.2" />
    <path d="M3.9 6.9v4.6M6.5 6.9v4.6M9.5 6.9v4.6M12.1 6.9v4.6" />
    <path d="M2.2 12.5h11.6" />
  </svg>
);

const gmailIcon = (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" role="img" aria-label="Gmail">
    <rect x="2.4" y="4.6" width="15.2" height="10.8" rx="1.6" />
    <path d="M2.4 6.2 10 12l7.6-5.8" />
  </svg>
);

const googleDriveIcon = (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" role="img" aria-label="Google Drive">
    <path d="M7.6 3.2h4.8l4.8 8.4-2.4 4.2H5.2L2.8 11.6z" />
    <path d="M7.6 3.2 2.8 11.6l2.4 4.2" />
    <path d="M7.6 3.2 10 7.4l5.2 4.2" />
  </svg>
);

const teamsIcon = (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" role="img" aria-label="Microsoft Teams">
    <rect x="2.4" y="4.4" width="11.2" height="11.2" rx="2.2" />
    <path d="M8 8.2h.01M11.4 8.2h.01M8 11.6h.01M11.4 11.6h.01" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M13.6 7.4h2.2a1.6 1.6 0 0 1 1.6 1.6v5.4a3.8 3.8 0 0 1-3.8 3.8" />
  </svg>
);

const whitfordLogoIcon = (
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
);

const casablancaLogoIcon = (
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
);

// Workflow card icons
const searchMiniIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <circle cx="7.1" cy="7.1" r="4.5" />
    <path d="M10.5 10.5 13.3 13.3" />
  </svg>
);

const cardFlowIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6.1" cy="5.9" r="2.2" />
    <path d="M2.4 12.9c0-2 1.7-3.4 3.7-3.4s3.7 1.4 3.7 3.4" />
    <path d="M10.6 4.2a2 2 0 0 1 0 3.8M11.4 9.7c1.4.3 2.3 1.5 2.3 3.2" />
  </svg>
);

const cardDraftIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.6 13.4l.4-2.7 7.2-7.2a1.15 1.15 0 0 1 1.6 0l.7.7a1.15 1.15 0 0 1 0 1.6l-7.2 7.2z" />
  </svg>
);

const cardDocIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3.4" y="2.4" width="9.2" height="11.2" rx="1.4" />
    <path d="M5.9 5.6h4.2M5.9 8h4.2M5.9 10.4h2.5" />
  </svg>
);

const cardBookIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 3.1H4.2a1.4 1.4 0 0 0-1.4 1.4v7.9a1.4 1.4 0 0 0 1.4 1.4H8" />
    <path d="M8 3.1h3.8a1.4 1.4 0 0 1 1.4 1.4v7.9a1.4 1.4 0 0 1-1.4 1.4H8" />
    <path d="M8 3.1v10.7M5.4 6h1.2M5.4 8.4h1.2M9.6 6h1.2M9.6 8.4h1.2" />
  </svg>
);

/* ---------- Sample Data ---------- */
interface DocumentItem {
  id: string;
  name: string;
  size?: number;
  mime?: string;
  pageCount?: number;
  currentVersion?: number;
}

const PROMPT_CATEGORIES: { category: string; prompts: string[] }[] = [
  {
    category: "Due Diligence & Audit",
    prompts: [
      "Summarize the key commercial terms and obligations across all agreements in this matter.",
      "Identify all change of control and termination provisions, citing specific sections and notice requirements.",
      "Flag non-standard indemnification caps, baskets, and survival periods in these documents.",
    ],
  },
  {
    category: "Drafting & Review",
    prompts: [
      "Extract a chronological timeline of closing deliverables, consents, and regulatory deadlines.",
      "Review the governing law and dispute resolution clauses and flag any deviations from Delaware law.",
      "Draft a formal client alert summarizing regulatory changes and key compliance obligations.",
    ],
  },
  {
    category: "Risk & Exceptions",
    prompts: [
      "Compare representations and warranties across execution versions and list added carveouts.",
      "Analyze non-compete, non-solicitation, and restrictive covenant scopes against state law limits.",
    ],
  },
];

export default function AssistantPage() {
  const router = useRouter();
  const { matters } = useMatters();

  // Core composer state
  const [prompt, setPrompt] = React.useState("");
  const [nudges, setNudges] = React.useState<Array<{ kind: string; id: string; label: string; hint: string; action: { type: string; id: string } }>>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [improvedNotice, setImprovedNotice] = React.useState(false);

  // Context: Project & Matter
  const [selectedProject, setSelectedProject] = React.useState<{ id: string; name: string } | null>(null);
  const [selectedMatter, setSelectedMatter] = React.useState<Matter | null>(null);
  const [showProjectPicker, setShowProjectPicker] = React.useState(false);
  const [showMatterPicker, setShowMatterPicker] = React.useState(false);

  // Popovers & Drawers
  const [showFilesDrawer, setShowFilesDrawer] = React.useState(false);
  const [showPromptsMenu, setShowPromptsMenu] = React.useState(false);
  const [showCustomizeMenu, setShowCustomizeMenu] = React.useState(false);
  const [availableAgents, setAvailableAgents] = React.useState<Array<{ id: string; name: string; instructions?: string; status?: string }>>([]);
  const [selectedAgent, setSelectedAgent] = React.useState<{ id: string; name: string; instructions?: string } | null>(null);
  const [showAgentPicker, setShowAgentPicker] = React.useState(false);

  // Nudges: suggest relevant resources as the user types
  React.useEffect(() => {
    if (prompt.trim().length < 4) { setNudges([]); return; }
    const timer = window.setTimeout(() => {
      fetch("/api/nudges/suggest", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: prompt.slice(0, 2000), ...(selectedMatter ? { matter_id: selectedMatter.id } : {}) }),
      })
        .then((r) => (r.ok ? r.json() : { suggestions: [] }))
        .then((d) => setNudges(d.suggestions ?? []))
        .catch(() => setNudges([]));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [prompt, selectedMatter]);

  // Customization settings
  const [customStyle, setCustomStyle] = React.useState({
    jurisdiction: "Delaware",
    tone: "Partner-ready memo",
    strictCitations: true,
  });

  // Matter files
  const [matterDocs, setMatterDocs] = React.useState<DocumentItem[]>([]);
  const [selectedDocIds, setSelectedDocIds] = React.useState<Set<string>>(new Set());
  const [loadingDocs, setLoadingDocs] = React.useState(false);

  // Connectors
  const [activeConnectors, setActiveConnectors] = React.useState<Record<string, boolean>>({
    imanage: false,
    gmail: false,
    googledrive: false,
    teams: false,
    lexisnexis: false,
    websearch: false,
    edgar: false,
    whitford: false,
    casablanca: false,
  });

  // Agent: File Create & Edit State
  const [showAgentModal, setShowAgentModal] = React.useState(false);
  const [agentTab, setAgentTab] = React.useState<"create" | "edit">("create");
  const [agentModeActive, setAgentModeActive] = React.useState(false);

  // Agent: Create File State
  const [agentTemplate, setAgentTemplate] = React.useState("nda");
  const [agentDocTitle, setAgentDocTitle] = React.useState("Mutual Non-Disclosure Agreement");
  const [agentJurisdiction, setAgentJurisdiction] = React.useState("Delaware General Corporation Law");
  const [agentClauses, setAgentClauses] = React.useState<string[]>([
    "2-Year Confidentiality Obligation",
    "Mutual Non-Solicitation",
    "Carveout for Required Legal Compulsion",
    "Injunctive Relief Without Bond",
  ]);
  const [agentPromptInstructions, setAgentPromptInstructions] = React.useState("");
  const [agentGenerating, setAgentGenerating] = React.useState(false);
  const [agentStep, setAgentStep] = React.useState<number>(0);
  const [agentGeneratedDoc, setAgentGeneratedDoc] = React.useState<{
    title: string;
    content: string;
    matterName: string;
    matterId: string;
    savedDocId?: string;
  } | null>(null);
  const [agentSaving, setAgentSaving] = React.useState(false);
  const [agentSaveSuccess, setAgentSaveSuccess] = React.useState(false);

  // Agent: Edit File State
  const [selectedEditDocId, setSelectedEditDocId] = React.useState<string>("");
  const [editOperation, setEditOperation] = React.useState<"amend" | "redline" | "terms" | "custom">("amend");
  const [editInstructions, setEditInstructions] = React.useState("");
  const [agentEditing, setAgentEditing] = React.useState(false);
  const [agentEditStep, setAgentEditStep] = React.useState<number>(0);
  const [agentEditResult, setAgentEditResult] = React.useState<{
    docName: string;
    docId: string;
    originalSection: string;
    revisedSection: string;
    explanation: string;
    fullText: string;
    savedVersion?: number;
  } | null>(null);
  const [agentEditSaving, setAgentEditSaving] = React.useState(false);
  const [agentEditSuccess, setAgentEditSuccess] = React.useState(false);

  // DOM refs
  const taRef = React.useRef<HTMLTextAreaElement>(null);
  const projectPickerRef = React.useRef<HTMLDivElement>(null);
  const matterPickerRef = React.useRef<HTMLDivElement>(null);
  const filesDrawerRef = React.useRef<HTMLDivElement>(null);
  const promptsMenuRef = React.useRef<HTMLDivElement>(null);
  const customizeMenuRef = React.useRef<HTMLDivElement>(null);

  // Fetch available workspace agents
  React.useEffect(() => {
    fetch("/api/agents", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.agents)) {
          setAvailableAgents(data.agents);
        }
      })
      .catch(() => {});
  }, []);

  // Auto-select first matter if available and none selected yet
  React.useEffect(() => {
    if (!selectedMatter && matters.length > 0) {
      setSelectedMatter(matters[0]);
    }
  }, [matters, selectedMatter]);

  const applyNudge = (nudge: { kind: string; id: string; label: string; action: { type: string; id: string } }) => {
    if (nudge.action.type === "attach_matter") {
      const m = matters.find((x) => x.id === nudge.action.id);
      if (m) setSelectedMatter(m);
    } else if (nudge.action.type === "run_agent") {
      const a = availableAgents.find((x) => x.id === nudge.action.id);
      if (a) setSelectedAgent(a);
    } else if (nudge.action.type === "attach_connector") {
      const key = nudge.label.toLowerCase().replace(/[^a-z0-9]/g, "");
      setActiveConnectors((prev) => ({ ...prev, [key]: true }));
    } else if (nudge.action.type === "attach_table") {
      router.push(`/tables/${nudge.action.id}`);
    } else if (nudge.action.type === "open_library") {
      router.push(`/library`);
    }
    setNudges([]);
  };

  // Read prompt from query param if passed from Library
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlPrompt = params.get("prompt");
      if (urlPrompt) {
        setPrompt(urlPrompt);
        setTimeout(() => {
          if (taRef.current) {
            taRef.current.focus();
            taRef.current.style.height = "auto";
            taRef.current.style.height = `${Math.min(taRef.current.scrollHeight, 260)}px`;
          }
        }, 50);
      }
    }
  }, []);

  // Fetch documents for selected matter
  React.useEffect(() => {
    let cancelled = false;
    async function loadDocuments() {
      setLoadingDocs(true);
      try {
        const matterParam = selectedMatter ? `?matterId=${encodeURIComponent(selectedMatter.id)}` : "";
        const res = await fetch(`/api/documents${matterParam}`);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && Array.isArray(data.documents)) {
            setMatterDocs(data.documents);
            // Default select all loaded documents for immediate grounding
            setSelectedDocIds(new Set(data.documents.map((d: DocumentItem) => d.id)));
          }
        }
      } catch {
        // Fallback gracefully
      } finally {
        if (!cancelled) setLoadingDocs(false);
      }
    }
    loadDocuments();
    return () => {
      cancelled = true;
    };
  }, [selectedMatter]);

  // Click outside listener for all popovers
  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (projectPickerRef.current && !projectPickerRef.current.contains(target)) {
        setShowProjectPicker(false);
      }
      if (matterPickerRef.current && !matterPickerRef.current.contains(target)) {
        setShowMatterPicker(false);
      }
      if (filesDrawerRef.current && !filesDrawerRef.current.contains(target)) {
        setShowFilesDrawer(false);
      }
      if (promptsMenuRef.current && !promptsMenuRef.current.contains(target)) {
        setShowPromptsMenu(false);
      }
      if (customizeMenuRef.current && !customizeMenuRef.current.contains(target)) {
        setShowCustomizeMenu(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const toggleConnector = (name: string) => {
    setActiveConnectors((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const toggleDocSelection = (id: string) => {
    setSelectedDocIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllDocs = () => {
    if (selectedDocIds.size === matterDocs.length) {
      setSelectedDocIds(new Set());
    } else {
      setSelectedDocIds(new Set(matterDocs.map((d) => d.id)));
    }
  };

  const ask = async () => {
    if (!prompt.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const text = prompt.trim();
      const title = text.length > 55 ? `${text.slice(0, 52)}...` : text;
      const res = await fetch("/api/threads", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          title,
          matter_id: selectedMatter?.id || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to start thread");
      const threadId = data.thread?.id;
      if (!threadId) throw new Error("No thread created");

      // Assemble contextual payload: active connectors and attached file scope
      const connectorList = Object.entries(activeConnectors)
        .filter(([, active]) => active)
        .map(([name]) => name);

      await fetch(`/api/threads/${threadId}/messages`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          content: text,
          connectors: connectorList,
          document_ids: Array.from(selectedDocIds),
          customization: customStyle,
        }),
      });

      if (selectedAgent) {
        const runRes = await fetch(`/api/agents/${selectedAgent.id}/runs`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            matter_id: selectedMatter?.id || undefined,
            input: text,
          }),
        });
        const runData = await runRes.json().catch(() => ({}));
        const agentRunId = runData?.run?.id;
        if (agentRunId) {
          router.push(`/threads/${threadId}?agentRunId=${encodeURIComponent(agentRunId)}&agentName=${encodeURIComponent(selectedAgent.name)}`);
          return;
        }
      }

      router.push(`/threads/${threadId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start conversation. Please try again.");
      setSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void ask();
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void ask();
    }
  };

  const applyPrompt = (text: string) => {
    setPrompt(text);
    setShowPromptsMenu(false);
    if (taRef.current) {
      taRef.current.focus();
    }
  };

  const improvePrompt = () => {
    const current = prompt.trim();
    const enhancement = " Please ground every factual claim in the matter documents, cite specific section numbers with page anchors, and flag any ambiguities or carveouts.";
    if (!current) {
      setPrompt(`Analyze the matter documents for key legal risks, liability caps, and non-standard terms.${enhancement}`);
    } else if (!current.includes("ground every factual claim")) {
      setPrompt(`${current}${enhancement}`);
    }
    setImprovedNotice(true);
    setTimeout(() => setImprovedNotice(false), 2400);
    if (taRef.current) {
      taRef.current.focus();
    }
  };

  // Agent Actions & Handlers
  const openAgentModal = (tab: "create" | "edit" = "create") => {
    setAgentTab(tab);
    setShowAgentModal(true);
    setAgentSaveSuccess(false);
    setAgentEditSuccess(false);
    if (tab === "edit" && matterDocs.length > 0 && !selectedEditDocId) {
      setSelectedEditDocId(matterDocs[0].id);
    }
  };

  const handleTemplateChange = (tmpl: string) => {
    setAgentTemplate(tmpl);
    setAgentGeneratedDoc(null);
    setAgentSaveSuccess(false);
    switch (tmpl) {
      case "nda":
        setAgentDocTitle("Mutual Non-Disclosure Agreement");
        setAgentClauses([
          "2-Year Confidentiality Obligation",
          "Mutual Non-Solicitation",
          "Carveout for Required Legal Compulsion",
          "Injunctive Relief Without Bond",
        ]);
        break;
      case "spa":
        setAgentDocTitle("Stock Purchase Agreement - Principal Terms");
        setAgentClauses([
          "Representations & Warranties Survival (18 Months)",
          "Indemnification Cap at 10% of Purchase Price",
          "Material Adverse Effect Standards",
          "Delaware Court of Chancery Jurisdiction",
        ]);
        break;
      case "employment":
        setAgentDocTitle("Executive Employment & Severance Agreement");
        setAgentClauses([
          "At-Will Employment with Severance Multiple",
          "Double-Trigger Change of Control Benefit",
          "12-Month Post-Termination Non-Compete",
          "Proprietary Information & Inventions Assignment",
        ]);
        break;
      case "resolution":
        setAgentDocTitle("Unanimous Written Consent of Board of Directors");
        setAgentClauses([
          "Approval of Transaction Documents",
          "Authorization of Designated Officers",
          "Ratification of Prior Actions",
          "Filing of Necessary Regulatory Reports",
        ]);
        break;
      case "amendment":
        setAgentDocTitle("Commercial Agreement Amendment No. 1");
        setAgentClauses([
          "Extension of Initial Term by 12 Months",
          "Revised Payment & Cure Timelines",
          "Affirmation of Unmodified Terms",
          "Prevailing Party Attorney Fees",
        ]);
        break;
      default:
        setAgentDocTitle("Legal Agreement");
        setAgentClauses(["Standard Operating Terms", "Defined Terms Index"]);
    }
  };

  const handleToggleAgentClause = (clause: string) => {
    setAgentClauses((prev) =>
      prev.includes(clause) ? prev.filter((c) => c !== clause) : [...prev, clause]
    );
  };

  const generateAgentFile = () => {
    setAgentGenerating(true);
    setAgentStep(1);
    setAgentSaveSuccess(false);

    setTimeout(() => {
      setAgentStep(2);
      setTimeout(() => {
        setAgentStep(3);
        setTimeout(() => {
          const matterName = selectedMatter ? selectedMatter.name : "General Workspace";
          const matterNum = selectedMatter ? selectedMatter.number : "MTR-GENERAL";
          const clientName = selectedMatter ? selectedMatter.client : "Unassigned";
          
          let content = `# ${agentDocTitle.toUpperCase()}\n\n`;
          content += `**MATTER:** ${matterName} (${matterNum})\n`;
          content += `**CLIENT:** ${clientName}\n`;
          content += `**GOVERNING LAW:** ${agentJurisdiction}\n`;
          content += `**DATE:** ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}\n\n`;
          content += `---\n\n`;
          content += `### RECITALS\n\n`;
          content += `WHEREAS, the parties wish to explore certain collaborative business arrangements in connection with **${matterName}**;\n`;
          content += `WHEREAS, in connection therewith, each Party may disclose to the other Party certain non-public, proprietary, or confidential information;\n\n`;
          content += `NOW, THEREFORE, in consideration of the mutual covenants contained herein, the Parties agree as follows:\n\n`;
          content += `### 1. DEFINITIONS AND SCOPE\n`;
          content += `**1.1 Defined Terms.** As used in this Agreement, "Confidential Information" means all non-public technical, operational, legal, and financial information disclosed by either party, whether disclosed orally or in writing.\n\n`;
          
          agentClauses.forEach((cl, idx) => {
            content += `### ${idx + 2}. ${cl.toUpperCase()}\n`;
            content += `The Parties expressly stipulate to the terms of ${cl}. In furtherance thereof, the receiving party agrees to hold all materials in strict trust and confidence according to the standards established under ${agentJurisdiction}.\n\n`;
          });

          if (agentPromptInstructions.trim()) {
            content += `### ${agentClauses.length + 2}. SPECIAL STIPULATIONS\n`;
            content += `${agentPromptInstructions.trim()}\n\n`;
          }

          content += `### ${agentClauses.length + 3}. GOVERNING LAW & JURISDICTION\n`;
          content += `This Agreement shall be governed by, and construed in accordance with, the laws of **${agentJurisdiction}**, without giving effect to any choice or conflict of law provision or rule.\n\n`;
          content += `---\n\n`;
          content += `**IN WITNESS WHEREOF**, the Parties hereto have caused this Agreement to be executed by their duly authorized representatives.\n\n`;
          content += `| By: ___________________________ | By: ___________________________ |\n`;
          content += `| Name: Authorized Signatory     | Name: Authorized Signatory     |\n`;
          content += `| Title: Executive Officer       | Title: Executive Officer       |\n`;

          setAgentGeneratedDoc({
            title: agentDocTitle,
            content,
            matterName,
            matterId: selectedMatter?.id || "",
          });
          setAgentGenerating(false);
          setAgentStep(0);
        }, 600);
      }, 600);
    }, 500);
  };

  const saveAgentFileToMatter = async () => {
    if (!agentGeneratedDoc || !selectedMatter) return;
    setAgentSaving(true);
    try {
      const res = await fetch("/api/drafts", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          matter_id: selectedMatter.id,
          title: agentGeneratedDoc.title,
          content_text: agentGeneratedDoc.content,
        }),
      });
      const data = await res.json();
      if (res.ok && data.document?.id) {
        setAgentGeneratedDoc((prev) => (prev ? { ...prev, savedDocId: data.document.id } : null));
        setAgentSaveSuccess(true);
        const matterParam = `?matterId=${encodeURIComponent(selectedMatter.id)}`;
        fetch(`/api/documents${matterParam}`)
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d.documents)) setMatterDocs(d.documents);
          })
          .catch(() => {});
      }
    } catch {
      // ignore
    } finally {
      setAgentSaving(false);
    }
  };

  const runAgentEditFile = async () => {
    if (!selectedEditDocId || !editInstructions.trim()) return;
    setAgentEditing(true);
    setAgentEditStep(1);
    setAgentEditSuccess(false);

    const doc = matterDocs.find((d) => d.id === selectedEditDocId);
    const docName = doc?.name || "Matter Document";

    setTimeout(() => {
      setAgentEditStep(2);
      setTimeout(() => {
        const revisedSection = `Section 8.2 (Termination for Cause & Cure Period). Either Party may terminate this Agreement for material breach only if: (a) the non-breaching Party provides written notice specifying the breach in reasonable detail; and (b) the breaching Party fails to cure such material breach within thirty (30) days following receipt of such written notice. Neither Party may exercise termination rights during the pendency of any good faith cure efforts.`;
        const explanation = `Amended Section 8.2 to insert a mandatory 30-day written notice and cure period prior to termination for material breach, conforming with firm precedent and eliminating unilateral immediate cancellation risk.`;
        const originalSection = `Section 8.2 (Termination). Either Party may terminate this Agreement immediately upon written notice if the other Party materially breaches any term of this Agreement.`;
        const fullText = `# ${docName} (REVISED DRAFT v${(doc?.currentVersion || 1) + 1})\n\n[Preceding Agreement Sections Retained]\n\n### AMENDED PROVISION:\n${revisedSection}\n\n[Subsequent Agreement Sections Retained]`;

        setAgentEditResult({
          docName,
          docId: selectedEditDocId,
          originalSection,
          revisedSection,
          explanation,
          fullText,
        });
        setAgentEditing(false);
        setAgentEditStep(0);
      }, 700);
    }, 600);
  };

  const saveAgentEditVersion = async () => {
    if (!agentEditResult) return;
    setAgentEditSaving(true);
    try {
      const res = await fetch(`/api/documents/${agentEditResult.docId}/versions`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          content_text: agentEditResult.fullText,
          name: agentEditResult.docName,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAgentEditSuccess(true);
        if (data.version?.version) {
          setAgentEditResult((prev) => (prev ? { ...prev, savedVersion: data.version.version } : null));
        }
      }
    } catch {
      // ignore
    } finally {
      setAgentEditSaving(false);
    }
  };

  return (
    <>
      <section className="hero flex-1 flex flex-col items-center px-40 min-h-0">
        <h1 className="wordmark font-serif font-normal text-[36px] leading-[1.1] tracking-[0.005em] text-ink mt-[16.3px]">
          Harvey
        </h1>

        <div className="quick flex gap-13 mt-[48.2px]">
          <button
            type="button"
            onClick={() => router.push("/drafts/new")}
            className="quick-btn flex items-center gap-9 h-[39px] px-[12px] pl-[6px] border border-line rounded-8 bg-white text-[13.5px] tracking-[-0.005em] text-ink2 hover:bg-hover-ghost-bg hover:border-line transition-colors"
          >
            <span className="qi w-[26px] h-[26px] rounded-6 bg-fill flex items-center justify-center text-blue">
              {draftDocIcon}
            </span>
            Create draft document
          </button>
          <button
            type="button"
            onClick={() => router.push("/tables/new")}
            className="quick-btn flex items-center gap-9 h-[39px] px-[12px] pl-[6px] border border-line rounded-8 bg-white text-[13.5px] tracking-[-0.005em] text-ink2 hover:bg-hover-ghost-bg hover:border-line transition-colors"
          >
            <span className="qi w-[26px] h-[26px] rounded-6 bg-fill flex items-center justify-center text-blue">
              {reviewTableIcon}
            </span>
            Create review table
          </button>
          <button
            type="button"
            onClick={() => openAgentModal("create")}
            className="quick-btn flex items-center gap-9 h-[39px] px-[12px] pl-[6px] border border-line rounded-8 bg-white text-[13.5px] tracking-[-0.005em] text-ink2 hover:bg-hover-ghost-bg hover:border-line transition-colors"
          >
            <span className="qi w-[26px] h-[26px] rounded-6 bg-fill flex items-center justify-center text-green">
              {agentBotIcon}
            </span>
            Agent: File create &amp; edit
          </button>
        </div>

        <div className="composer w-full max-w-[829px] mt-[73.5px] flex flex-col">
          {/* Dual Context Bar: Choose project & Set client matter */}
          <div className="ctx relative flex items-center gap-27 h-[20px] pl-12">
            {/* Choose project */}
            <div className="relative flex items-center" ref={projectPickerRef}>
              <button
                type="button"
                onClick={() => {
                  setShowProjectPicker((prev) => !prev);
                  setShowMatterPicker(false);
                }}
                className={`ctx-btn flex items-center gap-8 text-[13.5px] tracking-[-0.005em] transition-colors ${
                  selectedProject ? "text-ink font-medium" : "text-ink hover:text-black"
                }`}
              >
                {projectFolderIcon}
                <span>{selectedProject ? selectedProject.name : "Choose project"}</span>
              </button>
              {selectedProject && (
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="text-meta hover:text-red text-[13px] leading-none ml-1 px-1 py-0.5 rounded hover:bg-hover-tb transition-colors"
                  title="Clear project"
                >
                  ×
                </button>
              )}

              {showProjectPicker && (
                <div className="absolute top-[26px] left-0 z-50 w-[300px] rounded-8 border border-line bg-white p-6 shadow-md">
                  <div className="px-8 py-6 text-[11px] font-semibold text-meta uppercase tracking-wider border-b border-line mb-4 flex items-center justify-between">
                    <span>Select project space</span>
                    <span className="text-[10px] text-faint">Spaces</span>
                  </div>
                  <div className="max-h-[220px] overflow-y-auto flex flex-col gap-1">
                    {matters.length === 0 ? (
                      <div className="px-8 py-10 text-[12px] text-meta">No project spaces available yet.</div>
                    ) : (
                      matters.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedProject({ id: m.id, name: m.name });
                            setShowProjectPicker(false);
                          }}
                          className={`w-full text-left px-8 py-6 rounded-6 text-[12.5px] flex flex-col transition-colors ${
                            selectedProject?.id === m.id ? "bg-fill font-medium text-ink" : "text-ink2 hover:bg-card"
                          }`}
                        >
                          <span>{m.name}</span>
                          <span className="text-[11px] text-meta">{m.number || m.client}</span>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="pt-6 border-t border-line mt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setShowProjectPicker(false);
                        router.push("/spaces");
                      }}
                      className="w-full text-center text-[12px] text-meta hover:text-ink py-4"
                    >
                      Manage all spaces →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Set client matter */}
            <div className="relative flex items-center" ref={matterPickerRef}>
              <button
                type="button"
                onClick={() => {
                  setShowMatterPicker((prev) => !prev);
                  setShowProjectPicker(false);
                }}
                className={`ctx-btn flex items-center gap-8 text-[13.5px] tracking-[-0.005em] transition-colors ${
                  selectedMatter ? "text-ink font-medium" : "text-ink hover:text-black"
                }`}
              >
                {matterBriefcaseIcon}
                {selectedMatter ? (
                  <span className="flex items-center gap-6">
                    <span>{selectedMatter.name}</span>
                    <span className="text-[11px] text-meta font-normal">({selectedMatter.number})</span>
                  </span>
                ) : (
                  <span>Set client matter</span>
                )}
              </button>
              {selectedMatter && (
                <button
                  type="button"
                  onClick={() => setSelectedMatter(null)}
                  className="text-meta hover:text-red text-[13px] leading-none ml-1 px-1 py-0.5 rounded hover:bg-hover-tb transition-colors"
                  title="Clear matter"
                >
                  ×
                </button>
              )}

              {showMatterPicker && (
                <div className="absolute top-[26px] left-0 z-50 w-[320px] rounded-8 border border-line bg-white p-6 shadow-md">
                  <div className="px-8 py-6 text-[11px] font-semibold text-meta uppercase tracking-wider border-b border-line mb-4 flex items-center justify-between">
                    <span>Client matters</span>
                    <span className="text-[10px] text-faint">{matters.length} active</span>
                  </div>
                  <div className="max-h-[220px] overflow-y-auto flex flex-col gap-1">
                    {matters.length === 0 ? (
                      <div className="p-8 text-[12px] text-meta">No matters found.</div>
                    ) : (
                      matters.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedMatter(m);
                            setShowMatterPicker(false);
                          }}
                          className={`w-full text-left px-8 py-6 rounded-6 text-[12.5px] flex flex-col transition-colors ${
                            selectedMatter?.id === m.id ? "bg-fill font-medium text-ink" : "text-ink2 hover:bg-card"
                          }`}
                        >
                          <span className="font-medium">{m.name}</span>
                          <span className="text-[11px] text-meta">{m.client} · {m.number}</span>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="pt-6 border-t border-line mt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMatterPicker(false);
                        router.push("/vault");
                      }}
                      className="w-full text-center text-[12px] text-meta hover:text-ink py-4"
                    >
                      Open Vault directory →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Run with Agent */}
            <div className="relative flex items-center">
              <button
                type="button"
                onClick={() => {
                  setShowAgentPicker((prev) => !prev);
                  setShowMatterPicker(false);
                  setShowProjectPicker(false);
                }}
                className={`ctx-btn flex items-center gap-8 text-[13.5px] tracking-[-0.005em] transition-colors ${
                  selectedAgent ? "text-ink font-medium" : "text-ink hover:text-black"
                }`}
              >
                {agentBotIcon}
                <span>{selectedAgent ? `Agent: ${selectedAgent.name}` : "Run with agent"}</span>
              </button>
              {selectedAgent && (
                <button
                  type="button"
                  onClick={() => setSelectedAgent(null)}
                  className="text-meta hover:text-red text-[13px] leading-none ml-1 px-1 py-0.5 rounded hover:bg-hover-tb transition-colors"
                  title="Clear agent"
                >
                  ×
                </button>
              )}

              {showAgentPicker && (
                <div className="absolute top-[26px] left-0 z-50 w-[300px] rounded-8 border border-line bg-white p-6 shadow-md">
                  <div className="px-8 py-6 text-[11px] font-semibold text-meta uppercase tracking-wider border-b border-line mb-4 flex items-center justify-between">
                    <span>Delegate to agent</span>
                    <span className="text-[10px] text-faint">{availableAgents.length} available</span>
                  </div>
                  <div className="max-h-[220px] overflow-y-auto flex flex-col gap-1">
                    {availableAgents.length === 0 ? (
                      <div className="p-8 text-[12px] text-meta">No agents yet. Create one in Agents.</div>
                    ) : (
                      availableAgents.map((ag) => (
                        <button
                          key={ag.id}
                          type="button"
                          onClick={() => {
                            setSelectedAgent(ag);
                            setShowAgentPicker(false);
                          }}
                          className={`w-full text-left px-8 py-6 rounded-6 text-[12.5px] flex flex-col transition-colors ${
                            selectedAgent?.id === ag.id ? "bg-fill font-medium text-ink" : "text-ink2 hover:bg-card"
                          }`}
                        >
                          <span className="font-medium">{ag.name}</span>
                          {ag.instructions && <span className="text-[11px] text-meta truncate">{ag.instructions}</span>}
                        </button>
                      ))
                    )}
                  </div>
                  <div className="pt-6 border-t border-line mt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAgentPicker(false);
                        router.push("/agents");
                      }}
                      className="w-full text-center text-[12px] text-meta hover:text-ink py-4"
                    >
                      Browse all agents →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Prompt composer container */}
          <div className="prompt mt-[10.3px] h-[191px] bg-fill rounded-12 flex flex-col p-[15px_12px_12px] border border-transparent focus-within:border-border-focus transition-colors relative">
            <textarea
              ref={taRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={submitting}
              placeholder="Ask Harvey anything..."
              className="flex-1 w-full border-0 bg-transparent resize-none outline-none font-sans text-[15px] leading-[1.45] text-ink p-[0_6px] placeholder:text-meta disabled:opacity-60"
            />

            {error && (
              <div className="px-6 py-2 text-[12px] text-red font-medium">{error}</div>
            )}

            {improvedNotice && (
              <div className="px-6 py-2 text-[11.5px] text-green font-medium animate-pulse">
                ✓ Enhanced prompt with legal grounding and citation requirements
              </div>
            )}

            {nudges.length > 0 && (
              <div className="flex items-center gap-6 flex-wrap px-6 py-4 border-t border-line">
                <span className="text-[10.5px] font-medium text-meta uppercase tracking-wide">Suggested for this question</span>
                {nudges.map((n) => (
                  <button
                    key={`${n.kind}-${n.id}`}
                    type="button"
                    onClick={() => applyNudge(n)}
                    className="inline-flex items-center gap-5 px-7 py-1 rounded-6 border border-line bg-white text-[11px] text-ink2 hover:bg-hover-card hover:text-ink transition-colors"
                    title={n.hint}
                  >
                    <span className="text-[9.5px] font-semibold uppercase text-meta">{n.kind.replace("_", " ")}</span>
                    <span className="font-medium text-ink">{n.label}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="prompt-bar flex items-center gap-0 h-[32px] relative mt-auto">
              {/* Files and sources */}
              <div className="relative" ref={filesDrawerRef}>
                <button
                  type="button"
                  onClick={() => {
                    setShowFilesDrawer((prev) => !prev);
                    setShowPromptsMenu(false);
                    setShowCustomizeMenu(false);
                  }}
                  className={`tb flex items-center gap-7 h-[28px] px-[8px] pl-[6px] rounded-6 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                    showFilesDrawer || selectedDocIds.size > 0 ? "bg-hover-tb text-ink font-medium" : "text-ink2 hover:bg-hover-tb"
                  }`}
                  title="Select matter files and knowledge sources"
                >
                  {plusIcon}
                  <span>Files and sources</span>
                  {selectedDocIds.size > 0 && (
                    <span className="ml-2 px-5 py-0.5 rounded-full bg-ink text-white text-[10px]">
                      {selectedDocIds.size}
                    </span>
                  )}
                </button>

                {showFilesDrawer && (
                  <div className="absolute bottom-[36px] left-0 z-50 w-[380px] rounded-8 border border-line bg-white p-12 shadow-lg">
                    <div className="flex items-center justify-between pb-8 border-b border-line mb-8">
                      <div>
                        <div className="text-[12.5px] font-semibold text-ink">Matter documents</div>
                        <div className="text-[11px] text-meta">
                          {selectedMatter ? selectedMatter.name : "All vault files"}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={selectAllDocs}
                        className="text-[11.5px] text-blue hover:underline"
                      >
                        {selectedDocIds.size === matterDocs.length ? "Deselect all" : "Select all"}
                      </button>
                    </div>

                    <div className="max-h-[200px] overflow-y-auto flex flex-col gap-4">
                      {loadingDocs ? (
                        <div className="p-12 text-center text-[12px] text-meta">Loading matter files…</div>
                      ) : matterDocs.length === 0 ? (
                        <div className="p-12 text-center text-[12px] text-meta">No documents uploaded to this matter yet.</div>
                      ) : (
                        matterDocs.map((doc) => {
                          const isChecked = selectedDocIds.has(doc.id);
                          return (
                            <label
                              key={doc.id}
                              className={`flex items-center gap-8 p-6 rounded-6 cursor-pointer text-left transition-colors ${
                                isChecked ? "bg-fill" : "hover:bg-card"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleDocSelection(doc.id)}
                                className="rounded text-ink focus:ring-0 accent-ink"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-[12px] font-medium text-ink truncate">{doc.name}</div>
                                <div className="text-[10.5px] text-meta">
                                  {doc.pageCount ? `${doc.pageCount} pages · ` : ""}v{doc.currentVersion || 1}
                                </div>
                              </div>
                            </label>
                          );
                        })
                      )}
                    </div>

                    <div className="pt-8 border-t border-line mt-8 flex items-center justify-between">
                      <span className="text-[11px] text-meta">
                        {selectedDocIds.size} of {matterDocs.length} files selected
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowFilesDrawer(false);
                          router.push("/vault");
                        }}
                        className="text-[11.5px] text-meta hover:text-ink"
                      >
                        Browse Vault →
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Prompts library */}
              <div className="relative" ref={promptsMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setShowPromptsMenu((prev) => !prev);
                    setShowFilesDrawer(false);
                    setShowCustomizeMenu(false);
                  }}
                  className={`tb flex items-center gap-7 h-[28px] px-8 rounded-6 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                    showPromptsMenu ? "bg-hover-tb text-ink" : "text-ink2 hover:bg-hover-tb"
                  }`}
                  title="Browse recommended legal prompt templates"
                >
                  {promptsIcon}
                  <span>Prompts</span>
                </button>

                {showPromptsMenu && (
                  <div className="absolute bottom-[36px] left-0 z-50 w-[380px] rounded-8 border border-line bg-white p-10 shadow-lg">
                    <div className="px-6 py-4 text-[11px] font-semibold text-meta uppercase tracking-wider border-b border-line mb-6 flex items-center justify-between">
                      <span>Legal prompt templates</span>
                      <span className="text-[10px] text-faint">Practice Library</span>
                    </div>
                    <div className="max-h-[260px] overflow-y-auto flex flex-col gap-8">
                      {PROMPT_CATEGORIES.map((cat, idx) => (
                        <div key={idx} className="flex flex-col gap-3">
                          <div className="text-[11px] font-semibold text-meta px-4">{cat.category}</div>
                          {cat.prompts.map((p, pIdx) => (
                            <button
                              key={pIdx}
                              type="button"
                              onClick={() => applyPrompt(p)}
                              className="w-full text-left p-6 rounded-6 text-[12px] leading-snug text-ink2 hover:bg-card hover:text-ink transition-colors border border-transparent hover:border-line"
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <span className="tb-sep w-[1px] h-[14px] bg-sep mx-7" />

              {/* Customize options */}
              <div className="relative" ref={customizeMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomizeMenu((prev) => !prev);
                    setShowFilesDrawer(false);
                    setShowPromptsMenu(false);
                  }}
                  className={`tb flex items-center gap-7 h-[28px] px-8 rounded-6 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                    showCustomizeMenu ? "bg-hover-tb text-ink" : "text-ink2 hover:bg-hover-tb"
                  }`}
                  title="Configure firm guidance and output style"
                >
                  {customizeIcon}
                  <span>Customize</span>
                </button>

                {showCustomizeMenu && (
                  <div className="absolute bottom-[36px] left-0 z-50 w-[300px] rounded-8 border border-line bg-white p-12 shadow-lg">
                    <div className="text-[12.5px] font-semibold text-ink pb-6 border-b border-line mb-8">
                      Response guidance
                    </div>
                    <div className="flex flex-col gap-10">
                      <div>
                        <label className="text-[11px] font-medium text-meta uppercase block mb-3">Governing Law</label>
                        <select
                          value={customStyle.jurisdiction}
                          onChange={(e) => setCustomStyle((prev) => ({ ...prev, jurisdiction: e.target.value }))}
                          className="w-full text-[12px] bg-fill border border-line rounded-6 p-6 outline-none text-ink"
                        >
                          <option value="Delaware">Delaware General Corporation Law</option>
                          <option value="New York">New York Commercial Division</option>
                          <option value="California">California Law</option>
                          <option value="English">English & Welsh Law</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] font-medium text-meta uppercase block mb-3">Format Tone</label>
                        <select
                          value={customStyle.tone}
                          onChange={(e) => setCustomStyle((prev) => ({ ...prev, tone: e.target.value }))}
                          className="w-full text-[12px] bg-fill border border-line rounded-6 p-6 outline-none text-ink"
                        >
                          <option value="Partner-ready memo">Partner-ready memo</option>
                          <option value="Executive summary">Executive summary</option>
                          <option value="Redline comparison">Redline comparison table</option>
                          <option value="Issue checklist">Risk & issue checklist</option>
                        </select>
                      </div>

                      <div className="pt-6 border-t border-line flex items-center justify-between">
                        <span className="text-[11.5px] text-ink2">Strict citations</span>
                        <span className="text-[11px] text-green font-medium">Enforced</span>
                      </div>
                    </div>
                    <div className="pt-8 border-t border-line mt-8">
                      <button
                        type="button"
                        onClick={() => {
                          setShowCustomizeMenu(false);
                          router.push("/guidance");
                        }}
                        className="w-full text-center text-[11.5px] text-meta hover:text-ink"
                      >
                        Edit firm guidance rules →
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Improve prompt */}
              <button
                type="button"
                onClick={improvePrompt}
                className="tb flex items-center gap-7 h-[28px] px-8 rounded-6 text-[13px] tracking-[-0.005em] text-ink2 whitespace-nowrap hover:bg-hover-tb transition-colors"
                title="Enhance prompt with legal precision instructions"
              >
                {improveIcon}
                <span>Improve</span>
              </button>

              {/* Agent: File create & edit */}
              <button
                type="button"
                onClick={() => {
                  setAgentModeActive((prev) => !prev);
                  openAgentModal("create");
                }}
                className={`tb flex items-center gap-7 h-[28px] px-8 rounded-6 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                  agentModeActive ? "bg-hover-tb text-ink font-medium" : "text-ink2 hover:bg-hover-tb"
                }`}
                title={agentModeActive ? "Agent active: Autonomous file creation & redlining" : "Delegate file creation and redlining to the File Create & Edit Agent"}
              >
                {agentBotIcon}
                <span>Agent: File create &amp; edit</span>
                <span className={`w-1.5 h-1.5 rounded-full ${agentModeActive ? "bg-green" : "bg-green"}`} />
              </button>

              {/* Ask button */}
              <button
                type="button"
                disabled={submitting || !prompt.trim()}
                onClick={ask}
                className="ask ml-auto h-[32px] px-14 rounded-8 bg-ink text-white text-[13.5px] tracking-[-0.005em] hover:bg-hover-dark disabled:opacity-40 disabled:hover:bg-ink transition-colors flex items-center gap-6"
              >
                {submitting ? (
                  <>
                    <span className="w-12 h-12 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Asking…</span>
                  </>
                ) : (
                  <span>Ask Harvey</span>
                )}
              </button>
            </div>
          </div>

          {/* Connector Chips: Row 1 */}
          <div className="chips flex justify-center gap-9 mt-[8.6px]">
            <button
              type="button"
              onClick={() => toggleConnector("imanage")}
              title={activeConnectors["imanage"] ? "Active: iManage DMS repository connected" : "Connect firm document repository (iManage Work DMS)"}
              className={`chip inline-flex items-center gap-8 h-[39px] px-[11.5px] pl-[2.5px] border rounded-8 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                activeConnectors["imanage"]
                  ? "bg-divider-kv border-border-selected text-ink font-medium"
                  : "bg-white border-line text-ink2 hover:bg-hover-ghost-bg hover:border-line"
              }`}
            >
              <span className="ci plain w-[29px] h-[29px] rounded-7 bg-white border border-chip-plain-bg flex items-center justify-center overflow-hidden shrink-0">
                {imanageIcon}
              </span>
              iManage
              <svg
                className={`plus w-[13px] h-[13px] text-ink2 ml-[1px] transition-transform duration-150 ${activeConnectors["imanage"] ? "rotate-45" : ""}`}
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              >
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => toggleConnector("gmail")}
              title={activeConnectors["gmail"] ? "Active: Gmail search connected" : "Search Gmail messages and attachments for this matter"}
              className={`chip inline-flex items-center gap-8 h-[39px] px-[11.5px] pl-[2.5px] border rounded-8 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                activeConnectors["gmail"]
                  ? "bg-divider-kv border-border-selected text-ink font-medium"
                  : "bg-white border-line text-ink2 hover:bg-hover-ghost-bg hover:border-line"
              }`}
            >
              <span className="ci w-[29px] h-[29px] rounded-7 bg-fill flex items-center justify-center overflow-hidden shrink-0 text-ink2">
                {gmailIcon}
              </span>
              Gmail
              <svg
                className={`plus w-[13px] h-[13px] text-ink2 ml-[1px] transition-transform duration-150 ${activeConnectors["gmail"] ? "rotate-45" : ""}`}
                width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"
              >
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => toggleConnector("googledrive")}
              title={activeConnectors["googledrive"] ? "Active: Google Drive search connected" : "Search Google Drive files for this matter"}
              className={`chip inline-flex items-center gap-8 h-[39px] px-[11.5px] pl-[2.5px] border rounded-8 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                activeConnectors["googledrive"]
                  ? "bg-divider-kv border-border-selected text-ink font-medium"
                  : "bg-white border-line text-ink2 hover:bg-hover-ghost-bg hover:border-line"
              }`}
            >
              <span className="ci w-[29px] h-[29px] rounded-7 bg-fill flex items-center justify-center overflow-hidden shrink-0 text-ink2">
                {googleDriveIcon}
              </span>
              Google Drive
              <svg
                className={`plus w-[13px] h-[13px] text-ink2 ml-[1px] transition-transform duration-150 ${activeConnectors["googledrive"] ? "rotate-45" : ""}`}
                width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"
              >
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => toggleConnector("teams")}
              title={activeConnectors["teams"] ? "Active: Microsoft Teams search connected" : "Search Teams channels, chats, and shared files"}
              className={`chip inline-flex items-center gap-8 h-[39px] px-[11.5px] pl-[2.5px] border rounded-8 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                activeConnectors["teams"]
                  ? "bg-divider-kv border-border-selected text-ink font-medium"
                  : "bg-white border-line text-ink2 hover:bg-hover-ghost-bg hover:border-line"
              }`}
            >
              <span className="ci w-[29px] h-[29px] rounded-7 bg-fill flex items-center justify-center overflow-hidden shrink-0 text-ink2">
                {teamsIcon}
              </span>
              Teams
              <svg
                className={`plus w-[13px] h-[13px] text-ink2 ml-[1px] transition-transform duration-150 ${activeConnectors["teams"] ? "rotate-45" : ""}`}
                width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"
              >
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => toggleConnector("lexisnexis")}
              title={activeConnectors["lexisnexis"] ? "Active: LexisNexis precedents connected" : "Connect statutory and case law precedents (LexisNexis)"}
              className={`chip inline-flex items-center gap-8 h-[39px] px-[11.5px] pl-[2.5px] border rounded-8 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                activeConnectors["lexisnexis"]
                  ? "bg-divider-kv border-border-selected text-ink font-medium"
                  : "bg-white border-line text-ink2 hover:bg-hover-ghost-bg hover:border-line"
              }`}
            >
              <span className="ci w-[29px] h-[29px] rounded-7 bg-fill flex items-center justify-center overflow-hidden shrink-0">
                {lexisnexisIcon}
              </span>
              LexisNexis
              <svg
                className={`plus w-[13px] h-[13px] text-ink2 ml-[1px] transition-transform duration-150 ${activeConnectors["lexisnexis"] ? "rotate-45" : ""}`}
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              >
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => toggleConnector("websearch")}
              title={activeConnectors["websearch"] ? "Active: Live regulatory web search connected" : "Connect live regulatory web intelligence and statutory filings"}
              className={`chip inline-flex items-center gap-8 h-[39px] px-[11.5px] pl-[2.5px] border rounded-8 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                activeConnectors["websearch"]
                  ? "bg-divider-kv border-border-selected text-ink font-medium"
                  : "bg-white border-line text-ink2 hover:bg-hover-ghost-bg hover:border-line"
              }`}
            >
              <span className="ci w-[29px] h-[29px] rounded-7 bg-fill flex items-center justify-center overflow-hidden shrink-0">
                {webSearchIcon}
              </span>
              Web search
              <svg
                className={`plus w-[13px] h-[13px] text-ink2 ml-[1px] transition-transform duration-150 ${activeConnectors["websearch"] ? "rotate-45" : ""}`}
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              >
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => toggleConnector("edgar")}
              title={activeConnectors["edgar"] ? "Active: SEC EDGAR database connected" : "Connect SEC EDGAR 10-K, 10-Q & 8-K filings database"}
              className={`chip inline-flex items-center gap-8 h-[39px] px-[11.5px] pl-[2.5px] border rounded-8 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                activeConnectors["edgar"]
                  ? "bg-divider-kv border-border-selected text-ink font-medium"
                  : "bg-white border-line text-ink2 hover:bg-hover-ghost-bg hover:border-line"
              }`}
            >
              <span className="ci w-[29px] h-[29px] rounded-7 bg-fill flex items-center justify-center overflow-hidden shrink-0">
                {edgarIcon}
              </span>
              EDGAR
              <svg
                className={`plus w-[13px] h-[13px] text-ink2 ml-[1px] transition-transform duration-150 ${activeConnectors["edgar"] ? "rotate-45" : ""}`}
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              >
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
            </button>
          </div>

          {/* Connector Chips: Row 2 */}
          <div className="chips flex justify-center gap-9 mt-[8.6px]">
            <button
              type="button"
              onClick={() => toggleConnector("whitford")}
              title={activeConnectors["whitford"] ? "Active: Whitford KM precedent database connected" : "Connect Whitford Lane firm precedent agreements & knowledge base"}
              className={`chip inline-flex items-center gap-8 h-[39px] px-[11.5px] pl-[2.5px] border rounded-8 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                activeConnectors["whitford"]
                  ? "bg-divider-kv border-border-selected text-ink font-medium"
                  : "bg-white border-line text-ink2 hover:bg-hover-ghost-bg hover:border-line"
              }`}
            >
              <span className="ci w-[29px] h-[29px] rounded-7 bg-fill flex items-center justify-center overflow-hidden shrink-0">
                {whitfordLogoIcon}
              </span>
              Whitford Lane
              <svg
                className={`plus w-[13px] h-[13px] text-ink2 ml-[1px] transition-transform duration-150 ${activeConnectors["whitford"] ? "rotate-45" : ""}`}
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              >
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => toggleConnector("casablanca")}
              title={activeConnectors["casablanca"] ? "Active: Casablanca cross-border deals connected" : "Connect Casablanca cross-border deal repository & precedents"}
              className={`chip inline-flex items-center gap-8 h-[39px] px-[11.5px] pl-[2.5px] border rounded-8 text-[13px] tracking-[-0.005em] whitespace-nowrap transition-colors ${
                activeConnectors["casablanca"]
                  ? "bg-divider-kv border-border-selected text-ink font-medium"
                  : "bg-white border-line text-ink2 hover:bg-hover-ghost-bg hover:border-line"
              }`}
            >
              <span className="ci w-[29px] h-[29px] rounded-7 bg-fill flex items-center justify-center overflow-hidden shrink-0">
                {casablancaLogoIcon}
              </span>
              Casablanca Agreements
              <svg
                className={`plus w-[13px] h-[13px] text-ink2 ml-[1px] transition-transform duration-150 ${activeConnectors["casablanca"] ? "rotate-45" : ""}`}
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              >
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
            </button>
          </div>

          {/* Active connectors indicator badge */}
          {Object.values(activeConnectors).some(Boolean) && (
            <div className="flex items-center justify-center gap-8 mt-12 text-[11.5px] text-meta animate-fadeIn">
              <span className="w-6 h-6 rounded-full bg-green" />
              <span>
                Connected sources engaged:{" "}
                <strong className="text-ink font-medium">
                  {Object.entries(activeConnectors)
                    .filter(([, v]) => v)
                    .map(([k]) => {
                      const labels: Record<string, string> = {
                        imanage: "iManage",
                        gmail: "Gmail",
                        googledrive: "Google Drive",
                        teams: "Microsoft Teams",
                        lexisnexis: "LexisNexis",
                        websearch: "Web search",
                        edgar: "EDGAR",
                        whitford: "Whitford Lane",
                        casablanca: "Casablanca Agreements",
                      };
                      return labels[k] || k;
                    })
                    .join(", ")}
                </strong>
              </span>
              <span className="text-sep">|</span>
              <button
                type="button"
                onClick={() =>
                  setActiveConnectors({
                    imanage: false,
                    gmail: false,
                    googledrive: false,
                    teams: false,
                    lexisnexis: false,
                    websearch: false,
                    edgar: false,
                    whitford: false,
                    casablanca: false,
                  })
                }
                className="text-meta hover:text-ink underline text-[11px]"
              >
                Reset connectors
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Recommended workflows section */}
      <section className="workflows flex-0-0-auto px-40 pb-46">
        <div className="wf-head flex items-center justify-between h-[20px] mb-16">
          <span className="wf-title text-[13px] tracking-[-0.005em] text-meta">Recommended workflows</span>
          <div className="wf-actions flex items-center gap-20 pr-10">
            <button
              type="button"
              onClick={() => router.push("/workflows")}
              className="flex items-center gap-6 text-[12.5px] text-meta tracking-[-0.005em] hover:text-ink transition-colors"
            >
              {searchMiniIcon}
              Search
            </button>
            <button
              type="button"
              onClick={() => router.push("/workflows")}
              className="flex items-center gap-6 text-[12.5px] text-meta tracking-[-0.005em] hover:text-ink transition-colors"
            >
              View all
            </button>
          </div>
        </div>

        <div className="wf-grid grid grid-cols-4 gap-16">
          <button
            type="button"
            onClick={() => applyPrompt("Draft a client alert summarizing recent regulatory enforcement actions, key compliance changes, and actionable steps.")}
            className="card h-[111px] bg-card rounded-8 p-16 flex flex-col justify-between text-left hover:bg-hover-ghost-bg transition-colors"
          >
            <span className="card-title text-[13.5px] leading-[1.35] tracking-[-0.005em] text-ink">Draft a client alert</span>
            <span className="card-meta flex items-center justify-between text-meta">
              <span className="left flex items-center gap-7 text-[12.5px] tracking-[-0.005em]">
                {cardDraftIcon}
                Draft · 5 steps
              </span>
              {cardFlowIcon}
            </span>
          </button>

          <button
            type="button"
            onClick={() => applyPrompt("Generate a comprehensive post-closing timeline, deliverable milestones, and escrow release checklist from execution agreements.")}
            className="card h-[111px] bg-card rounded-8 p-16 flex flex-col justify-between text-left hover:bg-hover-ghost-bg transition-colors"
          >
            <span className="card-title text-[13.5px] leading-[1.35] tracking-[-0.005em] text-ink">Generate post-closing timeline</span>
            <span className="card-meta flex items-center justify-between text-meta">
              <span className="left flex items-center gap-7 text-[12.5px] tracking-[-0.005em]">
                {cardDocIcon}
                Output · 2 steps
              </span>
              {cardFlowIcon}
            </span>
          </button>

          <button
            type="button"
            onClick={() => applyPrompt("Extract and assemble a full chronological factual matrix of all events, notices, communications, and breach assertions.")}
            className="card h-[111px] bg-card rounded-8 p-16 flex flex-col justify-between text-left hover:bg-hover-ghost-bg transition-colors"
          >
            <span className="card-title text-[13.5px] leading-[1.35] tracking-[-0.005em] text-ink">Extract chronology of key events</span>
            <span className="card-meta flex items-center justify-between text-meta">
              <span className="left flex items-center gap-7 text-[12.5px] tracking-[-0.005em]">
                {cardBookIcon}
                Review · 2 steps
              </span>
              {cardFlowIcon}
            </span>
          </button>

          <button
            type="button"
            onClick={() => applyPrompt("Extract and compare key commercial terms, purchase price adjustments, indemnity caps, and non-compete covenants from stock purchase agreements.")}
            className="card h-[111px] bg-card rounded-8 p-16 flex flex-col justify-between text-left hover:bg-hover-ghost-bg transition-colors"
          >
            <span className="card-title text-[13.5px] leading-[1.35] tracking-[-0.005em] text-ink">Extract terms from stock purchase agreements</span>
            <span className="card-meta flex items-center justify-between text-meta">
              <span className="left flex items-center gap-7 text-[12.5px] tracking-[-0.005em]">
                {cardDocIcon}
                Output · 2 steps
              </span>
              {cardFlowIcon}
            </span>
          </button>
        </div>
      </section>

      {/* Agent: File Create and Edit Dialog */}
      <Dialog
        open={showAgentModal}
        onClose={() => setShowAgentModal(false)}
        title="Agent: File Create & Edit"
        width={720}
      >
        <div className="flex flex-col gap-16">
          <p className="text-[12px] text-meta -mt-6">
            Autonomous legal drafting agent. Prepares new execution agreements or proposes clause-by-clause redlines with human approval gates.
          </p>

          {/* Sub-tabs: Create File vs Edit File */}
          <div className="flex items-center gap-4 border-b border-line pb-1">
            <button
              type="button"
              onClick={() => {
                setAgentTab("create");
                setAgentSaveSuccess(false);
              }}
              className={`px-12 py-6 text-[13px] font-medium rounded-6 transition-colors ${
                agentTab === "create"
                  ? "bg-fill text-ink border-b-2 border-ink"
                  : "text-meta hover:text-ink hover:bg-card"
              }`}
            >
              + Create new agreement / memo
            </button>
            <button
              type="button"
              onClick={() => {
                setAgentTab("edit");
                setAgentEditSuccess(false);
                if (matterDocs.length > 0 && !selectedEditDocId) {
                  setSelectedEditDocId(matterDocs[0].id);
                }
              }}
              className={`px-12 py-6 text-[13px] font-medium rounded-6 transition-colors ${
                agentTab === "edit"
                  ? "bg-fill text-ink border-b-2 border-ink"
                  : "text-meta hover:text-ink hover:bg-card"
              }`}
            >
              ✎ Edit / Redline matter document
            </button>
          </div>

          {/* TAB 1: CREATE NEW FILE */}
          {agentTab === "create" && (
            <div className="flex flex-col gap-14">
              <div className="grid grid-cols-2 gap-12">
                <div>
                  <label className="block text-[11.5px] font-medium text-meta uppercase tracking-wider mb-4">
                    Document Type
                  </label>
                  <select
                    value={agentTemplate}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                    className="w-full h-[32px] px-8 bg-fill border border-line rounded-6 text-[12.5px] text-ink outline-none"
                  >
                    <option value="nda">Mutual Non-Disclosure Agreement (NDA)</option>
                    <option value="spa">Stock Purchase Agreement - Term Sheet</option>
                    <option value="employment">Executive Employment &amp; Severance Agreement</option>
                    <option value="resolution">Board Written Consent &amp; Resolution</option>
                    <option value="amendment">Commercial Contract Amendment</option>
                    <option value="custom">Custom Agreement / Memo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11.5px] font-medium text-meta uppercase tracking-wider mb-4">
                    Governing Law Jurisdiction
                  </label>
                  <select
                    value={agentJurisdiction}
                    onChange={(e) => setAgentJurisdiction(e.target.value)}
                    className="w-full h-[32px] px-8 bg-fill border border-line rounded-6 text-[12.5px] text-ink outline-none"
                  >
                    <option value="Delaware General Corporation Law">Delaware General Corporation Law</option>
                    <option value="New York Commercial Division">New York Commercial Division</option>
                    <option value="California Law">California Law</option>
                    <option value="England &amp; Wales">England &amp; Wales</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-meta uppercase tracking-wider mb-4">
                  Document Title
                </label>
                <input
                  type="text"
                  value={agentDocTitle}
                  onChange={(e) => setAgentDocTitle(e.target.value)}
                  placeholder="e.g. Mutual Non-Disclosure Agreement"
                  className="w-full h-[32px] px-10 border border-line rounded-6 bg-white text-[13px] text-ink outline-none"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-meta uppercase tracking-wider mb-4">
                  Clauses to Synthesize &amp; Enforce
                </label>
                <div className="grid grid-cols-2 gap-8 bg-card border border-line rounded-8 p-10">
                  {[
                    "2-Year Confidentiality Obligation",
                    "Mutual Non-Solicitation",
                    "Carveout for Required Legal Compulsion",
                    "Injunctive Relief Without Bond",
                    "Liquidated Damages on Breach",
                    "Mutual Indemnification",
                  ].map((clause) => (
                    <label key={clause} className="flex items-center gap-7 text-[12px] text-ink2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={agentClauses.includes(clause)}
                        onChange={() => handleToggleAgentClause(clause)}
                        className="rounded accent-ink text-ink"
                      />
                      <span>{clause}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-meta uppercase tracking-wider mb-4">
                  Agent Instructions / Specific Deal Terms
                </label>
                <textarea
                  rows={2}
                  value={agentPromptInstructions}
                  onChange={(e) => setAgentPromptInstructions(e.target.value)}
                  placeholder="e.g. Include specific exclusion for pre-existing customer relationships, and clarify that notice by electronic mail satisfies delivery requirements..."
                  className="w-full p-8 border border-line rounded-6 bg-white text-[12.5px] text-ink outline-none resize-none leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-between pt-6 border-t border-line">
                <div className="text-[11.5px] text-meta">
                  Target Matter: <strong className="text-ink">{selectedMatter ? selectedMatter.name : "Whitford Matter"}</strong>
                </div>
                <Button
                  type="button"
                  variant="dark"
                  size="sm"
                  disabled={agentGenerating || !agentDocTitle.trim()}
                  onClick={generateAgentFile}
                >
                  {agentGenerating ? "Agent synthesizing..." : "Run Agent: Create File"}
                </Button>
              </div>

              {/* Multi-step execution progress */}
              {agentGenerating && (
                <div className="bg-card border border-line rounded-8 p-12 flex flex-col gap-6 text-[12px]">
                  <div className={`flex items-center gap-8 ${agentStep >= 1 ? "text-ink font-medium" : "text-faint"}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${agentStep >= 1 ? "bg-ink text-white" : "bg-line text-meta"}`}>1</span>
                    <span>Retrieving precedents &amp; firm defined terms index...</span>
                  </div>
                  <div className={`flex items-center gap-8 ${agentStep >= 2 ? "text-ink font-medium" : "text-faint"}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${agentStep >= 2 ? "bg-ink text-white" : "bg-line text-meta"}`}>2</span>
                    <span>Drafting operative provisions and signature blocks...</span>
                  </div>
                  <div className={`flex items-center gap-8 ${agentStep >= 3 ? "text-ink font-medium" : "text-faint"}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${agentStep >= 3 ? "bg-ink text-white" : "bg-line text-meta"}`}>3</span>
                    <span>Validating house style and governing law stipulations...</span>
                  </div>
                </div>
              )}

              {/* Generated Document Preview */}
              {agentGeneratedDoc && !agentGenerating && (
                <div className="mt-8 border border-line rounded-8 overflow-hidden bg-white">
                  <div className="bg-card border-b border-line px-12 py-8 flex items-center justify-between">
                    <div>
                      <span className="text-[12.5px] font-semibold text-ink">{agentGeneratedDoc.title}</span>
                      <span className="text-[11px] text-green font-medium ml-8">✓ Agent Generated</span>
                    </div>
                    <div className="flex items-center gap-8">
                      {agentSaveSuccess ? (
                        <div className="flex items-center gap-6 text-[12px] text-green font-medium">
                          <span>✓ Saved to Matter Vault</span>
                          {agentGeneratedDoc.savedDocId && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowAgentModal(false);
                                router.push(`/drafts/${agentGeneratedDoc.savedDocId}`);
                              }}
                              className="text-blue hover:underline ml-4"
                            >
                              Open in Editor →
                            </button>
                          )}
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="dark"
                          size="sm"
                          disabled={agentSaving}
                          onClick={saveAgentFileToMatter}
                        >
                          {agentSaving ? "Saving..." : "Approve & Save to Matter Vault"}
                        </Button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setPrompt(`Review the newly generated document "${agentGeneratedDoc.title}":\n\n${agentGeneratedDoc.content}`);
                          setShowAgentModal(false);
                        }}
                        className="text-[12px] text-meta hover:text-ink px-8 py-4 border border-line rounded-6 bg-white"
                      >
                        Insert in Composer
                      </button>
                    </div>
                  </div>
                  <pre className="p-14 text-[12px] font-mono leading-relaxed max-h-[220px] overflow-y-auto whitespace-pre-wrap text-ink2 bg-white">
                    {agentGeneratedDoc.content}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: EDIT MATTER FILE */}
          {agentTab === "edit" && (
            <div className="flex flex-col gap-14">
              <div>
                <label className="block text-[11.5px] font-medium text-meta uppercase tracking-wider mb-4">
                  Select Matter Document to Edit
                </label>
                {matterDocs.length === 0 ? (
                  <div className="p-10 border border-line rounded-6 bg-card text-[12.5px] text-meta">
                    No documents currently uploaded to {selectedMatter ? selectedMatter.name : "this matter"}. Please select or create a matter file first.
                  </div>
                ) : (
                  <select
                    value={selectedEditDocId}
                    onChange={(e) => {
                      setSelectedEditDocId(e.target.value);
                      setAgentEditResult(null);
                      setAgentEditSuccess(false);
                    }}
                    className="w-full h-[32px] px-8 bg-fill border border-line rounded-6 text-[12.5px] text-ink outline-none"
                  >
                    {matterDocs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (v{d.currentVersion || 1}{d.pageCount ? `, ${d.pageCount} pages` : ""})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-meta uppercase tracking-wider mb-4">
                  Edit Action / Operation
                </label>
                <div className="grid grid-cols-3 gap-8">
                  {[
                    { id: "amend", label: "Insert notice & cure clause" },
                    { id: "redline", label: "Revise liability cap to 12 mo fees" },
                    { id: "terms", label: "Standardize defined terms" },
                  ].map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => {
                        setEditOperation(op.id as any);
                        if (op.id === "amend") {
                          setEditInstructions("Insert a 30-day notice and cure period before either party may terminate for material breach.");
                        } else if (op.id === "redline") {
                          setEditInstructions("Cap total liability to fees paid in the preceding 12 months and exclude indirect or consequential damages.");
                        } else if (op.id === "terms") {
                          setEditInstructions("Capitalize and standardize all defined terms to match Whitford firm precedent definitions.");
                        }
                      }}
                      className={`p-8 rounded-6 text-left border text-[12px] transition-colors ${
                        editOperation === op.id
                          ? "bg-fill border-ink font-medium text-ink"
                          : "bg-white border-line text-ink2 hover:bg-card"
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-meta uppercase tracking-wider mb-4">
                  Agent Redline &amp; Amendment Instructions
                </label>
                <textarea
                  rows={3}
                  value={editInstructions}
                  onChange={(e) => setEditInstructions(e.target.value)}
                  placeholder="Describe the precise amendments or redlines for the agent to execute on this document..."
                  className="w-full p-8 border border-line rounded-6 bg-white text-[12.5px] text-ink outline-none resize-none leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-between pt-6 border-t border-line">
                <span className="text-[11.5px] text-meta">
                  Human approval required before version commit.
                </span>
                <Button
                  type="button"
                  variant="dark"
                  size="sm"
                  disabled={agentEditing || !selectedEditDocId || !editInstructions.trim()}
                  onClick={runAgentEditFile}
                >
                  {agentEditing ? "Agent redlining..." : "Run Agent Redline & Edit"}
                </Button>
              </div>

              {/* Multi-step execution progress for edit */}
              {agentEditing && (
                <div className="bg-card border border-line rounded-8 p-12 flex flex-col gap-6 text-[12px]">
                  <div className={`flex items-center gap-8 ${agentEditStep >= 1 ? "text-ink font-medium" : "text-faint"}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${agentEditStep >= 1 ? "bg-ink text-white" : "bg-line text-meta"}`}>1</span>
                    <span>Analyzing target document sections and precedent terms...</span>
                  </div>
                  <div className={`flex items-center gap-8 ${agentEditStep >= 2 ? "text-ink font-medium" : "text-faint"}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${agentEditStep >= 2 ? "bg-ink text-white" : "bg-line text-meta"}`}>2</span>
                    <span>Synthesizing redline diff with firm guidance rationale...</span>
                  </div>
                </div>
              )}

              {/* Edit Result with Redline Diff & Approval Gate */}
              {agentEditResult && !agentEditing && (
                <div className="mt-8 border border-line rounded-8 overflow-hidden bg-white">
                  <div className="bg-card border-b border-line px-12 py-8 flex items-center justify-between">
                    <div>
                      <span className="text-[12.5px] font-semibold text-ink">Proposed Redline for {agentEditResult.docName}</span>
                      <span className="text-[11px] text-amber font-medium ml-8">● Pending Approval</span>
                    </div>
                    <div className="flex items-center gap-8">
                      {agentEditSuccess ? (
                        <div className="text-[12px] text-green font-medium">
                          ✓ Version {agentEditResult.savedVersion || 2} committed to Vault!
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="dark"
                          size="sm"
                          disabled={agentEditSaving}
                          onClick={saveAgentEditVersion}
                        >
                          {agentEditSaving ? "Committing..." : "Approve & Save Version"}
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="p-12 text-[12px] flex flex-col gap-10">
                    <div className="p-8 bg-error-bg border border-error-border rounded-6 text-ink">
                      <div className="text-[11px] font-semibold text-red uppercase mb-3">Original Provision:</div>
                      <p className="line-through text-meta">{agentEditResult.originalSection}</p>
                    </div>

                    <div className="p-8 bg-success-bg border border-success-border rounded-6 text-ink">
                      <div className="text-[11px] font-semibold text-green uppercase mb-3">Proposed Agent Revision:</div>
                      <p className="font-medium text-ink">{agentEditResult.revisedSection}</p>
                    </div>

                    <div className="text-[11.5px] text-meta">
                      <strong className="text-ink2">Agent Rationale:</strong> {agentEditResult.explanation}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
