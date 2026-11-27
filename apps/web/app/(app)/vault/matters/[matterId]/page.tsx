"use client";

import * as React from "react";
import Link from "next/link";
import { DocumentUpload } from "@/components/document-upload";
import { ManageAccessModal } from "@/components/manage-access-modal";

type Matter = {
  id: string;
  name: string;
  client: string;
  number: string;
  status: string;
  created_at: string;
  updated_at: string;
};

type Doc = {
  id: string;
  name: string;
  mime: string;
  size: number;
  status: string;
  createdAt: string;
  matterId?: string;
  matterName?: string;
};

type FactItem = {
  id: string;
  documentId: string;
  documentName: string;
  page: number;
  eventDate: string | null;
  sortDate: string | null;
  factType: string;
  summary: string;
  entities: string[];
  issues: string[];
  conflictStatus: "none" | "conflict" | "resolved";
  conflictNote: string | null;
  sourceExcerpt: string | null;
};

type FactSummary = {
  total: number;
  dated: number;
  conflicts: number;
  entities: string[];
  issues: string[];
};

type ClauseCategorySummary = {
  category: string;
  coverageCount: number;
  totalDocuments: number;
  outlierCount: number;
  dominantValue: string | null;
};

type DocumentClauseMatch = {
  documentId: string;
  documentName: string;
  category: string;
  found: boolean;
  page: number | null;
  excerpt: string | null;
  normalizedValue: string | null;
  isOutlier: boolean;
  outlierReason: string | null;
};

const mtile = (
  <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1.9 4.9a1.5 1.5 0 0 1 1.5-1.5h2.4l1.5 1.7h4.9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5H3.4a1.5 1.5 0 0 1-1.5-1.5z" />
  </svg>
);

const addIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <path d="M8 3.4v9.2M3.4 8h9.2" />
  </svg>
);

const askIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 10.4a2 2 0 0 1-2 2H4.8L2 15V4.6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z" />
  </svg>
);

const pdfIconSmall = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" className="text-red">
    <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
    <path d="M9.2 2.4v3.6h3.6" />
  </svg>
);

const docIconSmall = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" className="text-blue">
    <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
    <path d="M9.2 2.4v3.6h3.6" />
  </svg>
);

const xlsIconSmall = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className="text-green">
    <rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.6" />
    <path d="M2.6 6.4h10.8M6.6 6.4v7" />
  </svg>
);

const dotsIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="5.5" cy="12" r="1.6" />
    <circle cx="12" cy="12" r="1.6" />
    <circle cx="18.5" cy="12" r="1.6" />
  </svg>
);

const filterIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 6.4 8 3.4l3 3M11 9.6 8 12.6l-3-3" />
  </svg>
);

function formatSize(bytes: number) {
  if (!bytes || bytes === 0) return "0 KB";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function formatRelative(iso?: string) {
  if (!iso) return "recently";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-GB");
}

function docIcon(mime: string, name: string) {
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return <span className="di pdf w-[20px] h-[20px] shrink-0 rounded-5 bg-chip-pdf flex items-center justify-center">{pdfIconSmall}</span>;
  }
  if (
    mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    mime === "application/vnd.ms-excel" ||
    name.endsWith(".xlsx") ||
    name.endsWith(".xls")
  ) {
    return <span className="di xls w-[20px] h-[20px] shrink-0 rounded-5 bg-chip-xls flex items-center justify-center">{xlsIconSmall}</span>;
  }
  return <span className="di doc w-[20px] h-[20px] shrink-0 rounded-5 bg-chip-doc flex items-center justify-center">{docIconSmall}</span>;
}

function getDocType(mime: string, name: string) {
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "PDF";
  if (name.endsWith(".docx") || mime.includes("word")) return "DOCX";
  if (name.endsWith(".xlsx") || name.endsWith(".xls") || mime.includes("sheet") || mime.includes("excel")) return "XLSX";
  if (name.endsWith(".txt") || mime.includes("text")) return "TXT";
  return mime.toUpperCase().slice(0, 4);
}

export default function MatterDetailPage({ params }: { params: Promise<{ matterId: string }> }) {
  const resolved = React.use(params);
  const matterId = resolved.matterId;
  const [matter, setMatter] = React.useState<Matter | null>(null);
  const [docs, setDocs] = React.useState<Doc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState("Documents");

  const [uploadDocOpen, setUploadDocOpen] = React.useState(false);
  const [manageAccessOpen, setManageAccessOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [typeMenuOpen, setTypeMenuOpen] = React.useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = React.useState(false);
  const [selectedDocs, setSelectedDocs] = React.useState<Set<string>>(new Set());
  const [activeMenuDocId, setActiveMenuDocId] = React.useState<string | null>(null);
  const [facts, setFacts] = React.useState<FactItem[]>([]);
  const [factSummary, setFactSummary] = React.useState<FactSummary | null>(null);
  const [factsLoading, setFactsLoading] = React.useState(false);
  const [factsExtracting, setFactsExtracting] = React.useState(false);
  const [factFilter, setFactFilter] = React.useState<"all" | "conflicts">("all");
  const [selectedEntity, setSelectedEntity] = React.useState<string | null>(null);
  const [clauseCategories, setClauseCategories] = React.useState<ClauseCategorySummary[]>([]);
  const [clauseMatches, setClauseMatches] = React.useState<DocumentClauseMatch[]>([]);
  const [clausesLoading, setClausesLoading] = React.useState(false);
  const [folders, setFolders] = React.useState<Array<{ name: string; count: number }>>([]);
  const [docFolderMap, setDocFolderMap] = React.useState<Record<string, string>>({});
  const [activeFolder, setActiveFolder] = React.useState<string>("all");
  const [classifying, setClassifying] = React.useState(false);

  const classifyDocs = async () => {
    setClassifying(true);
    try {
      const res = await fetch(`/api/matters/${matterId}/documents/classify`, {
        method: "POST",
        credentials: "include",
        headers: { "Idempotency-Key": crypto.randomUUID() },
      });
      if (res.ok) {
        const data = await res.json();
        setFolders((data.folders ?? []) as Array<{ name: string; count: number }>);
        setDocFolderMap((data.classifications ?? {}) as Record<string, string>);
      }
    } finally {
      setClassifying(false);
    }
  };

  const loadData = React.useCallback(() => {
    Promise.all([
      fetch(`/api/matters/${matterId}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`/api/documents?matterId=${matterId}`, { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([m, d]) => {
        if ((m as { error?: { message?: string } }).error) {
          throw new Error((m as { error?: { message?: string } }).error?.message ?? "Failed to load matter");
        }
        setMatter(m as Matter);
        setDocs((d as { documents?: Doc[] }).documents ?? []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [matterId]);

  const loadFacts = React.useCallback(async () => {
    setFactsLoading(true);
    try {
      const res = await fetch(`/api/matters/${matterId}/facts`, { credentials: "include", cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setFacts((data.facts ?? []) as FactItem[]);
        setFactSummary((data.summary ?? null) as FactSummary | null);
      }
    } finally {
      setFactsLoading(false);
    }
  }, [matterId]);

  const extractFacts = async () => {
    setFactsExtracting(true);
    try {
      const res = await fetch(`/api/matters/${matterId}/facts/extract`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      });
      if (res.ok) {
        const data = await res.json();
        setFacts((data.facts ?? []) as FactItem[]);
        setFactSummary((data.summary ?? null) as FactSummary | null);
      }
    } finally {
      setFactsExtracting(false);
    }
  };

  const resolveFactConflict = async (factId: string) => {
    const res = await fetch(`/api/matters/${matterId}/facts/${factId}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conflictStatus: "resolved" }),
    });
    if (res.ok) {
      await loadFacts();
    }
  };

  const loadClauses = React.useCallback(async () => {
    setClausesLoading(true);
    try {
      const res = await fetch(`/api/matters/${matterId}/clauses`, { credentials: "include", cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setClauseCategories((data.categories ?? []) as ClauseCategorySummary[]);
        setClauseMatches((data.matches ?? []) as DocumentClauseMatch[]);
      }
    } finally {
      setClausesLoading(false);
    }
  }, [matterId]);

  React.useEffect(() => {
    loadData();
    void loadFacts();
    const onUploaded = () => loadData();
    window.addEventListener("harvey:document-uploaded", onUploaded);
    return () => window.removeEventListener("harvey:document-uploaded", onUploaded);
  }, [loadData, loadFacts]);

  // Click outside to close dropdowns
  React.useEffect(() => {
    const handleClick = () => {
      setTypeMenuOpen(false);
      setStatusMenuOpen(false);
      setActiveMenuDocId(null);
    };
    window.addEventListener("click", handleClick);
    return () => window.removeEventListener("click", handleClick);
  }, []);

  const filteredDocs = React.useMemo(() => {
    return docs.filter((d) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        d.name.toLowerCase().includes(q) ||
        getDocType(d.mime, d.name).toLowerCase().includes(q);

      if (!matchQuery) return false;

      if (typeFilter !== "all") {
        const t = getDocType(d.mime, d.name).toLowerCase();
        if (t !== typeFilter) return false;
      }

      if (statusFilter !== "all") {
        const s = (d.status || "").toLowerCase();
        if (statusFilter === "reviewed" && !s.includes("review") && s !== "reviewed") return false;
        if (statusFilter === "in review" && !s.includes("in review")) return false;
        if (statusFilter === "processing" && !s.includes("processing")) return false;
      }

      if (activeFolder !== "all") {
        if (docFolderMap[d.id] !== activeFolder) return false;
      }

      return true;
    });
  }, [docs, searchQuery, typeFilter, statusFilter, activeFolder, docFolderMap]);

  const toggleSelectAll = () => {
    if (selectedDocs.size === filteredDocs.length) {
      setSelectedDocs(new Set());
    } else {
      setSelectedDocs(new Set(filteredDocs.map((d) => d.id)));
    }
  };

  const toggleSelectDoc = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedDocs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteDoc = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to remove this document from the matter?")) return;
    try {
      await fetch(`/api/documents/${id}`, { method: "DELETE" });
      setDocs((prev) => prev.filter((d) => d.id !== id));
    } catch {}
  };

  if (loading) {
    return (
      <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[22px_40px_40px_32px]">
        <p className="text-[13.5px] text-meta">Loading matter…</p>
      </main>
    );
  }

  if (error || !matter) {
    return (
      <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[22px_40px_40px_32px]">
        <p className="text-[13.5px] text-red">{error ?? "Matter not found"}</p>
        <Link href="/vault" className="text-[12.5px] text-ink underline mt-8">
          Back to Vault
        </Link>
      </main>
    );
  }

  const owners = ["MT", "AK", "RS", "JL"];

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[22px_40px_40px_32px]">
      <div className="flex items-center">
        <div className="crumb flex items-center gap-7 text-[12.5px] text-faint">
          <Link href="/vault" className="hover:text-ink"><span>Vault</span></Link>
          <span>/</span>
          <b className="text-ink font-medium">{matter.name}</b>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <button
            onClick={() => setUploadDocOpen(true)}
            className="btn ghost flex items-center gap-6 h-[30px] px-12 rounded-6 border border-line bg-white font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-ghost-bg hover:border-hover-ghost-border transition-colors cursor-pointer"
          >
            {addIcon}
            Add documents
          </button>
          <Link
            href={`/assistant?matterId=${matter.id}`}
            className="btn dark flex items-center gap-6 h-[30px] px-12 rounded-6 bg-ink text-white font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark transition-colors cursor-pointer"
          >
            {askIcon}
            Ask about this matter
          </Link>
        </div>
      </div>

      <div className="hd flex gap-14 items-start mt-20">
        <span className="mtile w-[42px] h-[42px] shrink-0 rounded-11 bg-fill flex items-center justify-center text-ink">
          {mtile}
        </span>
        <div>
          <h1 className="m-0 text-[22px] font-semibold tracking-[-0.018em] text-ink flex items-center gap-10">
            {matter.name}
            <span className="pill inline-flex items-center gap-5 h-[20px] px-[7px] rounded-5 bg-green-pill-bg border border-green-pill-border text-[11px] font-medium text-green">
              <span className="i w-[5px] h-[5px] rounded-full bg-green" />
              Active
            </span>
          </h1>
          <p className="mt-6 text-[13px] text-meta max-w-[660px] leading-[1.5]">
            Supply agreement, amendments and related correspondence for the {matter.name.toLowerCase()} engagement.
          </p>
          <div className="hdmeta mt-10 flex items-center gap-16 text-[12px] text-faint">
            <span>Client · {matter.client}</span>
            <span>{docs.length} documents</span>
            <span className="avs flex ml-6 pl-2">
              {owners.map((o, i) => (
                <span
                  key={i}
                  className={`av w-[19px] h-[19px] rounded-[50%] bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center border-[1.5px] border-white ${
                    i === 0 ? "ml-0" : "-ml-[5px]"
                  }`}
                >
                  {o}
                </span>
              ))}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs flex items-center gap-2 mt-24 border-b border-line">
        <button
          className={`tab h-[34px] px-12 text-[12.5px] border-b-[1.5px] mb-[-1px] transition-colors cursor-pointer ${
            activeTab === "Documents"
              ? "text-ink font-medium border-b-ink"
              : "border-transparent text-meta hover:text-ink"
          }`}
          onClick={() => setActiveTab("Documents")}
        >
          Documents <span className="n text-[11px] text-faint ml-5">{docs.length}</span>
        </button>
        <button
          className={`tab h-[34px] px-12 text-[12.5px] border-b-[1.5px] mb-[-1px] transition-colors cursor-pointer ${
            activeTab === "Review tables"
              ? "text-ink font-medium border-b-ink"
              : "border-transparent text-meta hover:text-ink"
          }`}
          onClick={() => setActiveTab("Review tables")}
        >
          Review tables <span className="n text-[11px] text-faint ml-5">3</span>
        </button>
        <button
          className={`tab h-[34px] px-12 text-[12.5px] border-b-[1.5px] mb-[-1px] transition-colors cursor-pointer ${
            activeTab === "Assistant"
              ? "text-ink font-medium border-b-ink"
              : "border-transparent text-meta hover:text-ink"
          }`}
          onClick={() => setActiveTab("Assistant")}
        >
          Assistant <span className="n text-[11px] text-faint ml-5">12</span>
        </button>
        <button
          className={`tab h-[34px] px-12 text-[12.5px] border-b-[1.5px] mb-[-1px] transition-colors cursor-pointer ${
            activeTab === "Activity"
              ? "text-ink font-medium border-b-ink"
              : "border-transparent text-meta hover:text-ink"
          }`}
          onClick={() => setActiveTab("Activity")}
        >
          Activity
        </button>
        <button
          className={`tab h-[34px] px-12 text-[12.5px] border-b-[1.5px] mb-[-1px] transition-colors cursor-pointer ${
            activeTab === "Fact Graph"
              ? "text-ink font-medium border-b-ink"
              : "border-transparent text-meta hover:text-ink"
          }`}
          onClick={() => setActiveTab("Fact Graph")}
        >
          Fact Graph{" "}
          {factSummary && factSummary.total > 0 && (
            <span className="n text-[11px] text-faint ml-5">{factSummary.total}</span>
          )}
        </button>
        <button
          className={`tab h-[34px] px-12 text-[12.5px] border-b-[1.5px] mb-[-1px] transition-colors cursor-pointer ${
            activeTab === "Clause Matrix"
              ? "text-ink font-medium border-b-ink"
              : "border-transparent text-meta hover:text-ink"
          }`}
          onClick={() => {
            setActiveTab("Clause Matrix");
            if (clauseCategories.length === 0 && !clausesLoading) void loadClauses();
          }}
        >
          Clause Matrix
        </button>
      </div>

      {/* Main Content Columns */}
      <div className="cols flex gap-24 mt-20 items-start">
        <div className="left flex-1 min-w-0">
          {activeTab === "Documents" && (
            <>
              {/* Toolbar */}
              <div className="toolbar flex items-center gap-8 mb-12">
                <label className="search flex items-center gap-8 h-[30px] px-10 bg-fill rounded-8 text-meta w-[240px] focus-within:ring-1 focus-within:ring-ink">
                  {searchIcon()}
                  <input
                    type="text"
                    placeholder="Search this matter"
                    aria-label="Search this matter"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink placeholder-faint"
                  />
                </label>

                {/* Type Filter */}
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setTypeMenuOpen(!typeMenuOpen);
                      setStatusMenuOpen(false);
                    }}
                    className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 font-sans text-[12.5px] text-ink hover:bg-hover-ghost-bg cursor-pointer"
                  >
                    Type {typeFilter !== "all" ? `(${typeFilter.toUpperCase()})` : ""}
                    {filterIcon}
                  </button>

                  {typeMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute left-0 top-[34px] z-40 bg-white border border-line rounded-8 shadow-md p-6 w-[150px] text-[12px] space-y-2"
                    >
                      <div className="px-8 py-3 text-[11px] font-semibold text-meta uppercase tracking-wider">File Type</div>
                      {(["all", "pdf", "docx", "xlsx", "txt"] as const).map((t) => (
                        <button
                          key={t}
                          onClick={() => {
                            setTypeFilter(t);
                            setTypeMenuOpen(false);
                          }}
                          className={`w-full text-left px-8 py-5 rounded-4 flex items-center justify-between ${
                            typeFilter === t ? "bg-fill text-ink font-medium" : "text-meta hover:bg-fill hover:text-ink"
                          }`}
                        >
                          <span>{t === "all" ? "All types" : t.toUpperCase()}</span>
                          {typeFilter === t && <span className="text-[11px]">✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Status Filter */}
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setStatusMenuOpen(!statusMenuOpen);
                      setTypeMenuOpen(false);
                    }}
                    className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 font-sans text-[12.5px] text-ink hover:bg-hover-ghost-bg cursor-pointer"
                  >
                    Status {statusFilter !== "all" ? `(${statusFilter})` : ""}
                    {filterIcon}
                  </button>

                  {statusMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute left-0 top-[34px] z-40 bg-white border border-line rounded-8 shadow-md p-6 w-[150px] text-[12px] space-y-2"
                    >
                      <div className="px-8 py-3 text-[11px] font-semibold text-meta uppercase tracking-wider">Status</div>
                      {(["all", "reviewed", "in review", "processing"] as const).map((s) => (
                        <button
                          key={s}
                          onClick={() => {
                            setStatusFilter(s);
                            setStatusMenuOpen(false);
                          }}
                          className={`w-full text-left px-8 py-5 rounded-4 flex items-center justify-between capitalize ${
                            statusFilter === s ? "bg-fill text-ink font-medium" : "text-meta hover:bg-fill hover:text-ink"
                          }`}
                        >
                          <span>{s === "all" ? "All status" : s}</span>
                          {statusFilter === s && <span className="text-[11px]">✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void classifyDocs()}
                  disabled={classifying || docs.length === 0}
                  className="h-[30px] px-10 border border-line rounded-8 bg-white text-[12px] font-medium text-ink hover:bg-card disabled:opacity-50 cursor-pointer"
                >
                  {classifying ? "Organizing…" : "AI organize folders"}
                </button>

                {selectedDocs.size > 0 && (
                  <Link
                    href={`/assistant?matterId=${matter.id}&documentIds=${Array.from(selectedDocs).join(",")}`}
                    className="ml-auto inline-flex items-center h-[30px] px-12 rounded-6 bg-ink text-white text-[12px] font-medium no-underline"
                  >
                    Ask Assistant ({selectedDocs.size} selected)
                  </Link>
                )}
              </div>

              {folders.length > 0 && (
                <div className="flex flex-wrap items-center gap-6 mb-10">
                  <button
                    type="button"
                    onClick={() => setActiveFolder("all")}
                    className={`h-[26px] px-10 rounded-6 border text-[11.5px] cursor-pointer ${
                      activeFolder === "all" ? "bg-ink text-white border-ink" : "bg-white text-ink2 border-line"
                    }`}
                  >
                    All folders ({docs.length})
                  </button>
                  {folders.map((f) => (
                    <button
                      key={f.name}
                      type="button"
                      onClick={() => setActiveFolder(f.name)}
                      className={`h-[26px] px-10 rounded-6 border text-[11.5px] cursor-pointer ${
                        activeFolder === f.name ? "bg-ink text-white border-ink" : "bg-white text-ink2 border-line hover:bg-card"
                      }`}
                    >
                      {f.name} ({f.count})
                    </button>
                  ))}
                </div>
              )}

              {/* Documents Table */}
              <div className="tablewrap border border-line rounded-10 overflow-hidden bg-white">
                <div className="thead grid grid-cols-[26px_2.6fr_0.55fr_0.6fr_0.5fr_0.7fr_0.9fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
                  <span
                    onClick={toggleSelectAll}
                    className={`chk w-[14px] h-[14px] border rounded-4 cursor-pointer flex items-center justify-center ${
                      selectedDocs.size > 0 && selectedDocs.size === filteredDocs.length
                        ? "bg-ink border-ink text-white"
                        : "border-border-active"
                    }`}
                  >
                    {selectedDocs.size > 0 && selectedDocs.size === filteredDocs.length ? "✓" : ""}
                  </span>
                  <span>Document</span>
                  <span>Type</span>
                  <span>Size</span>
                  <span>Added by</span>
                  <span>Added</span>
                  <span>Status</span>
                  <span></span>
                </div>

                {filteredDocs.length === 0 ? (
                  <div className="p-24 text-center text-meta text-[12.5px]">
                    No documents found matching your filter criteria.
                  </div>
                ) : (
                  filteredDocs.map((d) => {
                    const isSelected = selectedDocs.has(d.id);
                    const isMenuOpen = activeMenuDocId === d.id;
                    const docType = getDocType(d.mime, d.name);

                    return (
                      <div
                        key={d.id}
                        className="drow grid grid-cols-[26px_2.6fr_0.55fr_0.6fr_0.5fr_0.7fr_0.9fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-hover-card last:border-b-0 text-[12.5px] text-ink2 cursor-pointer hover:bg-hover-ghost-bg relative"
                      >
                        <span
                          onClick={(e) => toggleSelectDoc(d.id, e)}
                          className={`chk w-[14px] h-[14px] border rounded-4 cursor-pointer flex items-center justify-center ${
                            isSelected ? "bg-ink border-ink text-white" : "border-border-active"
                          }`}
                        >
                          {isSelected ? "✓" : ""}
                        </span>

                        <Link
                          href={`/documents/${d.id}`}
                          className="dname flex items-center gap-9 text-ink whitespace-nowrap truncate hover:underline"
                        >
                          {docIcon(d.mime, d.name)}
                          <span className="truncate">{d.name}</span>
                        </Link>

                        <span className="dt text-meta text-[12px]">{docType}</span>
                        <span className="ds text-meta text-[12px]">{formatSize(d.size)}</span>

                        <span className="dby text-meta text-[12px]">
                          <span className="av w-[19px] h-[19px] rounded-[50%] bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center border-[1.5px] border-white">
                            {d.name.charAt(0).toUpperCase()}
                          </span>
                        </span>

                        <span className="dw text-meta text-[12px]">{formatRelative(d.createdAt)}</span>

                        <span className="dst">
                          {d.status === "Reviewed" || d.status === "active" ? (
                            <span className="st done text-[11px] font-medium text-green">Reviewed</span>
                          ) : d.status === "In review" ? (
                            <span className="st prog text-[11px] font-medium text-amber">In review</span>
                          ) : (
                            <span className="dash text-[11px] text-faint">—</span>
                          )}
                        </span>

                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuDocId(isMenuOpen ? null : d.id);
                            }}
                            className="dots w-[24px] h-[24px] rounded-6 flex items-center justify-center text-faint hover:bg-fill hover:text-ink2 cursor-pointer"
                            aria-label="More options"
                          >
                            {dotsIcon}
                          </button>

                          {isMenuOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 top-[28px] z-50 bg-white border border-line rounded-8 shadow-lg p-6 w-[170px] text-[12px] space-y-2"
                            >
                              <Link
                                href={`/documents/${d.id}`}
                                className="block px-8 py-5 rounded-4 text-ink hover:bg-fill"
                              >
                                View document
                              </Link>
                              <Link
                                href={`/assistant?matterId=${matter.id}&documentId=${d.id}`}
                                className="block px-8 py-5 rounded-4 text-ink hover:bg-fill"
                              >
                                Ask assistant
                              </Link>
                              <button
                                onClick={(e) => handleDeleteDoc(d.id, e)}
                                className="w-full text-left px-8 py-5 rounded-4 text-red hover:bg-chip-pdf"
                              >
                                Delete document
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {activeTab === "Review tables" && (
            <div className="border border-line rounded-10 p-24 bg-white text-center">
              <h3 className="text-[13px] font-semibold text-ink m-0 mb-6">Review tables for {matter.name}</h3>
              <p className="text-[12px] text-meta m-0 mb-16">
                Compare terms across credit agreements, lease schedules, and termination clauses with cell citations.
              </p>
              <Link
                href={`/tables/new?matterId=${matter.id}`}
                className="inline-flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12px] font-medium hover:bg-hover-dark"
              >
                + Create review table
              </Link>
            </div>
          )}

          {activeTab === "Assistant" && (
            <div className="border border-line rounded-10 p-24 bg-white text-center">
              <h3 className="text-[13px] font-semibold text-ink m-0 mb-6">Matter Chat History</h3>
              <p className="text-[12px] text-meta m-0 mb-16">
                Ask questions grounded in {matter.name}'s vault documents with verifiable page citations.
              </p>
              <Link
                href={`/assistant?matterId=${matter.id}`}
                className="inline-flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12px] font-medium hover:bg-hover-dark"
              >
                Start chat in this matter
              </Link>
            </div>
          )}

          {activeTab === "Activity" && (
            <div className="border border-line rounded-10 p-20 bg-white">
              <h3 className="text-[13px] font-semibold text-ink m-0 mb-12">Audit trail &amp; activity</h3>
              {docs.length === 0 ? (
                <p className="text-[12px] text-meta m-0">No recorded activity on this matter yet.</p>
              ) : (
                <div className="divide-y divide-hover-card text-[12px] text-meta">
                  {docs.slice(0, 10).map((d) => (
                    <div key={d.id} className="py-8 flex justify-between">
                      <span>Document uploaded: <b>{d.name}</b></span>
                      <span className="text-faint">{new Date(d.createdAt).toLocaleDateString("en-GB")}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "Fact Graph" && (
            <div className="flex flex-col gap-12">
              <div className="border border-line rounded-10 p-16 bg-white flex flex-wrap items-center justify-between gap-12">
                <div>
                  <h3 className="text-[13px] font-semibold text-ink m-0">Fact Graph &amp; Chronology</h3>
                  <p className="text-[12px] text-meta m-0 mt-2">
                    Extracted events, obligations, entities, and cross-document conflicts grounded in {matter.name}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void extractFacts()}
                  disabled={factsExtracting}
                  className="h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12px] font-medium hover:bg-hover-dark disabled:opacity-60 cursor-pointer"
                >
                  {factsExtracting ? "Extracting…" : facts.length > 0 ? "Re-extract facts" : "Extract facts"}
                </button>
              </div>

              {factSummary && factSummary.total > 0 && (
                <div className="grid grid-cols-4 gap-8">
                  <div className="border border-line rounded-10 bg-white p-12">
                    <div className="text-[16px] font-semibold text-ink">{factSummary.total}</div>
                    <div className="text-[11px] text-meta">Extracted facts</div>
                  </div>
                  <div className="border border-line rounded-10 bg-white p-12">
                    <div className="text-[16px] font-semibold text-ink">{factSummary.dated}</div>
                    <div className="text-[11px] text-meta">Chronology dates</div>
                  </div>
                  <div className="border border-line rounded-10 bg-white p-12">
                    <div className={`text-[16px] font-semibold ${factSummary.conflicts > 0 ? "text-red" : "text-green"}`}>
                      {factSummary.conflicts}
                    </div>
                    <div className="text-[11px] text-meta">Active conflicts</div>
                  </div>
                  <div className="border border-line rounded-10 bg-white p-12">
                    <div className="text-[16px] font-semibold text-ink">{factSummary.entities.length}</div>
                    <div className="text-[11px] text-meta">Linked entities</div>
                  </div>
                </div>
              )}

              {facts.length > 0 && (
                <div className="flex flex-wrap items-center gap-6">
                  <button
                    type="button"
                    onClick={() => {
                      setFactFilter("all");
                      setSelectedEntity(null);
                    }}
                    className={`h-[26px] px-10 rounded-6 text-[11.5px] border cursor-pointer ${
                      factFilter === "all" && !selectedEntity
                        ? "bg-ink text-white border-ink"
                        : "bg-white text-ink2 border-line hover:bg-card"
                    }`}
                  >
                    All ({facts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFactFilter(factFilter === "conflicts" ? "all" : "conflicts")}
                    className={`h-[26px] px-10 rounded-6 text-[11.5px] border cursor-pointer ${
                      factFilter === "conflicts"
                        ? "bg-[var(--chip-pdf)] text-red border-[var(--red)]/40"
                        : "bg-white text-ink2 border-line hover:bg-card"
                    }`}
                  >
                    Conflicts ({facts.filter((f) => f.conflictStatus === "conflict").length})
                  </button>
                  {factSummary?.entities.slice(0, 6).map((ent) => (
                    <button
                      key={ent}
                      type="button"
                      onClick={() => setSelectedEntity(selectedEntity === ent ? null : ent)}
                      className={`h-[26px] px-10 rounded-6 text-[11.5px] border cursor-pointer ${
                        selectedEntity === ent
                          ? "bg-fill text-ink border-ink font-medium"
                          : "bg-white text-meta border-line hover:text-ink"
                      }`}
                    >
                      {ent}
                    </button>
                  ))}
                </div>
              )}

              {factsLoading ? (
                <div className="border border-line rounded-10 p-20 bg-white text-[12px] text-meta">Loading facts…</div>
              ) : facts.length === 0 ? (
                <div className="border border-line rounded-10 p-24 bg-white text-center text-[12px] text-meta">
                  No facts extracted yet. Click <b>Extract facts</b> to build a source-linked chronology and conflict graph.
                </div>
              ) : (
                <div className="flex flex-col gap-8">
                  {facts
                    .filter((f) => (factFilter === "conflicts" ? f.conflictStatus === "conflict" : true))
                    .filter((f) => (selectedEntity ? f.entities.includes(selectedEntity) : true))
                    .map((f) => (
                      <div key={f.id} className="border border-line rounded-10 bg-white p-14 flex flex-col gap-8">
                        <div className="flex items-center justify-between gap-8 flex-wrap">
                          <div className="flex items-center gap-8">
                            <span className="px-8 py-2 rounded-6 bg-fill border border-line text-[11px] font-semibold text-ink">
                              {f.eventDate ?? "Undated"}
                            </span>
                            <span className="px-6 py-2 rounded-full bg-card border border-line text-[10.5px] uppercase text-meta font-medium">
                              {f.factType}
                            </span>
                            {f.conflictStatus === "conflict" && (
                              <span className="px-6 py-2 rounded-full bg-[var(--chip-pdf)] text-red text-[10.5px] font-semibold">
                                Conflict flagged
                              </span>
                            )}
                            {f.conflictStatus === "resolved" && (
                              <span className="px-6 py-2 rounded-full bg-chip-green text-green text-[10.5px] font-semibold">
                                Resolved
                              </span>
                            )}
                          </div>
                          <Link
                            href={`/documents/${f.documentId}?page=${f.page}`}
                            className="text-[11.5px] text-ink2 hover:underline"
                          >
                            {f.documentName} · p. {f.page}
                          </Link>
                        </div>

                        <p className="text-[12.5px] text-ink leading-[1.45] m-0">{f.summary}</p>

                        {(f.entities.length > 0 || f.issues.length > 0) && (
                          <div className="flex flex-wrap gap-6">
                            {f.entities.map((ent) => (
                              <span key={ent} className="px-6 py-1 rounded-4 bg-card border border-line text-[10.5px] text-ink2">
                                {ent}
                              </span>
                            ))}
                            {f.issues.map((iss) => (
                              <span key={iss} className="px-6 py-1 rounded-4 bg-chip-doc text-blue text-[10.5px] font-medium">
                                {iss}
                              </span>
                            ))}
                          </div>
                        )}

                        {f.conflictStatus === "conflict" && f.conflictNote && (
                          <div className="rounded-8 border border-[var(--red)]/40 bg-[var(--chip-pdf)] p-8 flex items-center justify-between gap-10">
                            <span className="text-[11.5px] text-red">{f.conflictNote}</span>
                            <button
                              type="button"
                              onClick={() => void resolveFactConflict(f.id)}
                              className="h-[24px] px-8 rounded-6 border border-line bg-white text-[11px] text-ink hover:bg-card shrink-0 cursor-pointer"
                            >
                              Mark resolved
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "Clause Matrix" && (
            <div className="flex flex-col gap-12">
              <div className="border border-line rounded-10 p-16 bg-white flex flex-wrap items-center justify-between gap-12">
                <div>
                  <h3 className="text-[13px] font-semibold text-ink m-0">Clause-Level Portfolio Benchmarking</h3>
                  <p className="text-[12px] text-meta m-0 mt-2">
                    Compare key contract clauses across {matter.name} and spot deviations from portfolio norms.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadClauses()}
                  disabled={clausesLoading}
                  className="h-[30px] px-12 rounded-6 border border-line bg-white text-[12px] font-medium text-ink hover:bg-card cursor-pointer"
                >
                  {clausesLoading ? "Scanning…" : "Refresh matrix"}
                </button>
              </div>

              {clauseCategories.length > 0 && (
                <div className="grid grid-cols-3 gap-8">
                  {clauseCategories.map((c) => (
                    <div key={c.category} className="border border-line rounded-10 bg-white p-12 flex flex-col gap-4">
                      <div className="flex items-center justify-between gap-6">
                        <span className="text-[12px] font-semibold text-ink">{c.category}</span>
                        {c.outlierCount > 0 && (
                          <span className="px-6 py-0.5 rounded-full bg-[var(--chip-pdf)] text-red text-[10px] font-semibold">
                            {c.outlierCount} outlier{c.outlierCount > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                      <div className="text-[11.5px] text-meta">
                        Coverage: {c.coverageCount} / {c.totalDocuments} docs
                        {c.dominantValue ? ` · Norm: ${c.dominantValue}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {clausesLoading ? (
                <div className="border border-line rounded-10 p-20 bg-white text-[12px] text-meta">
                  Scanning matter documents for clause benchmarks…
                </div>
              ) : clauseMatches.filter((m) => m.found).length === 0 ? (
                <div className="border border-line rounded-10 p-24 bg-white text-center text-[12px] text-meta">
                  No indexed contract clauses found across this matter&apos;s documents yet.
                </div>
              ) : (
                <div className="border border-line rounded-10 bg-white overflow-hidden">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="h-[38px] border-b border-line bg-card text-[11.5px] font-semibold text-meta">
                        <th className="px-12">Document</th>
                        <th className="px-12">Clause</th>
                        <th className="px-12">Position</th>
                        <th className="px-12">Excerpt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-[12px]">
                      {clauseMatches
                        .filter((m) => m.found)
                        .map((m) => (
                          <tr key={`${m.documentId}-${m.category}`} className="align-top">
                            <td className="px-12 py-10 font-medium text-ink whitespace-nowrap">
                              <Link
                                href={`/documents/${m.documentId}${m.page ? `?page=${m.page}` : ""}`}
                                className="hover:underline text-ink"
                              >
                                {m.documentName}
                              </Link>
                              {m.page && <div className="text-[11px] text-meta font-normal">p. {m.page}</div>}
                            </td>
                            <td className="px-12 py-10 text-ink2 whitespace-nowrap">{m.category}</td>
                            <td className="px-12 py-10 whitespace-nowrap">
                              <span
                                className={`px-6 py-1 rounded-full text-[10.5px] font-medium ${
                                  m.isOutlier ? "bg-[var(--chip-pdf)] text-red" : "bg-chip-green text-green"
                                }`}
                              >
                                {m.normalizedValue ?? "Found"}
                              </span>
                              {m.outlierReason && (
                                <div className="text-[10.5px] text-red mt-3">{m.outlierReason}</div>
                              )}
                            </td>
                            <td className="px-12 py-10 text-meta leading-[1.4] max-w-[360px]">
                              {m.excerpt}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Details Rail */}
        <div className="right w-[280px] shrink-0">
          <div className="card border border-line rounded-10 p-[15px_16px] mb-14 bg-white">
            <h2 className="m-0 mb-[10px] text-[12.5px] font-semibold text-ink">Matter details</h2>
            <div className="kv flex justify-between gap-12 text-[12px] text-meta py-6">
              <span>Client</span>
              <b className="font-medium text-ink text-right">{matter.client}</b>
            </div>
            <div className="kv flex justify-between gap-12 text-[12px] text-meta border-t border-divider-kv py-6">
              <span>Matter number</span>
              <b className="font-medium text-ink text-right">{matter.number}</b>
            </div>
            <div className="kv flex justify-between gap-12 text-[12px] text-meta border-t border-divider-kv py-6">
              <span>Status</span>
              <b className="font-medium text-ink text-right">{matter.status}</b>
            </div>
            <div className="kv flex justify-between gap-12 text-[12px] text-meta border-t border-divider-kv py-6">
              <span>Opened</span>
              <b className="font-medium text-ink text-right">
                {new Date(matter.created_at).toLocaleDateString("en-GB")}
              </b>
            </div>
            <div className="kv flex justify-between gap-12 text-[12px] text-meta border-t border-divider-kv py-6 items-center">
              <span>Access</span>
              <button
                onClick={() => setManageAccessOpen(true)}
                className="font-medium text-ink text-right hover:underline cursor-pointer bg-none border-0 p-0"
              >
                Manage access →
              </button>
            </div>
          </div>

          <div className="card border border-line rounded-10 p-[15px_16px] bg-white">
            <h2 className="m-0 mb-[10px] text-[12.5px] font-semibold text-ink">Recent activity</h2>
            {docs.length === 0 ? (
              <p className="text-[11.5px] text-meta m-0">No recent activity yet.</p>
            ) : (
              docs.slice(0, 4).map((d, idx) => (
                <div
                  key={d.id}
                  className={`act flex gap-9 py-8 text-[11.5px] text-meta leading-[1.45] ${idx > 0 ? "border-t border-divider-kv" : ""}`}
                >
                  <span className="av w-[19px] h-[19px] shrink-0 mt-1 rounded-[50%] bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center border-[1.5px] border-white">
                    {d.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 truncate">
                    Uploaded <b className="text-ink2 font-medium">{d.name}</b>
                    <span className="t block mt-2 text-faint">{new Date(d.createdAt).toLocaleDateString("en-GB")}</span>
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <DocumentUpload
        open={uploadDocOpen}
        onClose={() => setUploadDocOpen(false)}
        defaultMatterId={matter.id}
        matters={[{ id: matter.id, name: matter.name }]}
        onSuccess={loadData}
      />

      <ManageAccessModal
        open={manageAccessOpen}
        onClose={() => setManageAccessOpen(false)}
        matterId={matter.id}
        matterName={matter.name}
      />
    </main>
  );
}

function searchIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <circle cx="7.1" cy="7.1" r="4.4" />
      <path d="M10.4 10.4 13.2 13.2" />
    </svg>
  );
}
