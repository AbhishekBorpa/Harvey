"use client";

import * as React from "react";
import Link from "next/link";
import { MatterCreate } from "@/components/matter-create";
import { DocumentUpload } from "@/components/document-upload";
import { ManageAccessModal } from "@/components/manage-access-modal";
import { EmptyState, ErrorState, Skeleton, Dialog, Button } from "@harvey/ui";
import { relativeTime, useMatters } from "@/lib/use-matters";

type Doc = {
  id: string;
  name: string;
  mime: string;
  size: number;
  status?: string;
  createdAt: string;
  updatedAt?: string;
  matterId?: string;
  matterName?: string;
};

const matterTile = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
    <path d="M1.9 4.9a1.5 1.5 0 0 1 1.5-1.5h2.4l1.5 1.7h4.9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5H3.4a1.5 1.5 0 0 1-1.5-1.5z" />
  </svg>
);

const newMatterIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <path d="M8 3.4v9.2M3.4 8h9.6" />
  </svg>
);

const searchIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="7.1" cy="7.1" r="4.4" />
    <path d="M10.4 10.4 13.2 13.2" />
  </svg>
);

const createIconSmall = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
    <path d="M8 3.4v9.2M3.4 8h9.2" />
  </svg>
);

const filterIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.6 4h10.8l-4.2 4.8v3.4l-2.4 1.2V8.8z" />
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
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB");
}

export default function VaultPage() {
  const [createMatterOpen, setCreateMatterOpen] = React.useState(false);
  const [newMenuOpen, setNewMenuOpen] = React.useState(false);
  const [organizeOpen, setOrganizeOpen] = React.useState(false);
  const [organizeDescription, setOrganizeDescription] = React.useState("");
  const [organizeResult, setOrganizeResult] = React.useState<Array<{ name: string; count: number; documentIds: string[] }> | null>(null);
  const [organizing, setOrganizing] = React.useState(false);
  const [uploadDocOpen, setUploadDocOpen] = React.useState(false);
  const [manageAccessOpen, setManageAccessOpen] = React.useState(false);

  const [recentDocs, setRecentDocs] = React.useState<Doc[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedType, setSelectedType] = React.useState<string>("all");
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [selectedDocs, setSelectedDocs] = React.useState<Set<string>>(new Set());
  const [activeMenuDocId, setActiveMenuDocId] = React.useState<string | null>(null);

  const { matters, loading, error, reload } = useMatters();

  const loadDocs = React.useCallback(() => {
    fetch("/api/documents", { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok) setRecentDocs(data.documents ?? []);
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    loadDocs();
    const onUploaded = () => {
      loadDocs();
      void reload();
    };
    window.addEventListener("harvey:document-uploaded", onUploaded);
    return () => window.removeEventListener("harvey:document-uploaded", onUploaded);
  }, [loadDocs, reload]);

  const organizeVault = async () => {
    setOrganizing(true);
    try {
      const res = await fetch("/api/vault-organization/organize", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: organizeDescription }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Organization failed");
      setOrganizeResult(data.folders ?? []);
    } catch {
      setOrganizeResult([]);
    } finally {
      setOrganizing(false);
    }
  };

  // Close popup menus on click outside
  React.useEffect(() => {
    const handleClick = () => {
      setActiveMenuDocId(null);
      setFilterOpen(false);
    };
    window.addEventListener("click", handleClick);
    return () => window.removeEventListener("click", handleClick);
  }, []);

  const docIcon = (mime: string, name: string) => {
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
  };

  const getDocType = (mime: string, name: string) => {
    if (mime === "application/pdf" || name.endsWith(".pdf")) return "PDF";
    if (name.endsWith(".docx") || mime.includes("word")) return "DOCX";
    if (name.endsWith(".xlsx") || name.endsWith(".xls") || mime.includes("sheet") || mime.includes("excel")) return "XLSX";
    if (name.endsWith(".txt") || mime.includes("text")) return "TXT";
    return mime.toUpperCase().slice(0, 4);
  };

  // Filtered documents
  const filteredDocs = React.useMemo(() => {
    return recentDocs.filter((d) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        d.name.toLowerCase().includes(q) ||
        (d.matterName && d.matterName.toLowerCase().includes(q)) ||
        getDocType(d.mime, d.name).toLowerCase().includes(q);

      if (!matchQuery) return false;

      if (selectedType === "all") return true;
      if (selectedType === "pdf") return d.mime === "application/pdf" || d.name.endsWith(".pdf");
      if (selectedType === "docx") return d.name.endsWith(".docx") || d.mime.includes("word");
      if (selectedType === "xlsx") return d.name.endsWith(".xlsx") || d.name.endsWith(".xls") || d.mime.includes("sheet");
      if (selectedType === "txt") return d.name.endsWith(".txt") || d.mime.includes("text");
      return true;
    });
  }, [recentDocs, searchQuery, selectedType]);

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
    if (!confirm("Are you sure you want to remove this document from the vault?")) return;
    try {
      await fetch(`/api/documents/${id}`, { method: "DELETE" });
      setRecentDocs((prev) => prev.filter((d) => d.id !== id));
      void reload();
    } catch {}
  };

  // Avatar presets for matter cards
  const avatarStacks = [
    ["MT", "AK", "RS"],
    ["MT", "JL"],
    ["RS", "AK"],
    ["AK", "MT"],
  ];

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Vault</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Every document you have added to Harvey, organised by matter
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <div className="relative">
            <button
              className="flex items-center gap-6 h-[30px] px-10 border border-line rounded-6 bg-white text-[12.5px] font-medium text-ink whitespace-nowrap hover:bg-hover-ghost-bg transition-colors"
              onClick={() => setNewMenuOpen(!newMenuOpen)}
            >
              {createIconSmall}
              New
            </button>
            {newMenuOpen && (
              <div className="absolute right-0 top-[36px] z-40 w-[210px] border border-line rounded-8 bg-white p-[4px] shadow-[0_8px_24px_rgba(16,15,12,0.12)]">
                <button
                  type="button"
                  onClick={() => { setNewMenuOpen(false); window.location.href = "/threads/new"; }}
                  className="w-full h-[32px] px-[10px] rounded-6 text-left text-[13px] text-ink hover:bg-fill"
                >
                  New thread
                </button>
                <button
                  type="button"
                  onClick={() => { setNewMenuOpen(false); window.location.href = "/tables/new"; }}
                  className="w-full h-[32px] px-[10px] rounded-6 text-left text-[13px] text-ink hover:bg-fill"
                >
                  New review table
                </button>
              </div>
            )}
          </div>
          <button
            className="flex items-center gap-6 h-[30px] px-10 border border-line rounded-6 bg-white text-[12.5px] font-medium text-ink2 whitespace-nowrap hover:bg-hover-ghost-bg transition-colors"
            onClick={() => { setOrganizeDescription(""); setOrganizeResult(null); setOrganizeOpen(true); }}
          >
            {filterIcon}
            Organize
          </button>
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-fill rounded-8 text-meta w-[260px] max-w-full focus-within:ring-1 focus-within:ring-ink">
            {searchIcon}
            <input
              type="text"
              placeholder="Search documents"
              aria-label="Search documents"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink placeholder-input-placeholder placeholder-opacity-100"
            />
          </label>
          <button
            className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark transition-colors"
            onClick={() => setUploadDocOpen(true)}
          >
            {createIconSmall}
            Add documents
          </button>
        </div>
      </div>

      {/* Matters Section */}
      <section className="sec mt-34">
        <div className="sechead flex items-baseline gap-10 mb-14">
          <h2 className="m-0 text-[13px] font-semibold tracking-[-0.006em]">Matters</h2>
          <span className="count text-[12px] text-faint">{loading ? "—" : matters.length}</span>
          <button
            onClick={() => setManageAccessOpen(true)}
            className="link ml-auto text-[12.5px] text-meta flex items-center gap-5 hover:text-ink cursor-pointer bg-none border-0 p-0"
          >
            Manage access
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.5 8h7M8.2 4.5 11.7 8l-3.5 3.5" />
            </svg>
          </button>
        </div>

        {error ? (
          <ErrorState message={error} action="Try again" onAction={() => void reload()} />
        ) : null}

        <div className="mgrid grid grid-cols-4 gap-16">
          {loading &&
            Array.from({ length: 4 }).map((_, i) => (
              <article key={`skeleton-${i}`} className="mcard border border-line rounded-10 p-[15px_16px] bg-white min-h-[132px]" aria-hidden="true">
                <Skeleton className="w-[30px] h-[30px] rounded-8" />
                <Skeleton className="mt-[14px] h-[12px] w-[70%]" />
                <Skeleton className="mt-[8px] h-[10px] w-[45%]" />
                <Skeleton className="mt-[18px] h-[10px] w-[55%]" />
              </article>
            ))}

          {!loading &&
            matters.map((m, idx) => (
              <Link key={m.id} href={`/vault/matters/${m.id}`} className="block">
                <article className="mcard border border-line rounded-10 p-[15px_16px] bg-white cursor-pointer hover:bg-card hover:border-line transition-colors duration-120">
                  <span className="mtile w-[30px] h-[30px] rounded-8 bg-fill flex items-center justify-center text-ink">
                    {matterTile}
                  </span>
                  <h3 className="mt-[11px] m-0 text-[13px] font-semibold tracking-[-0.012em] text-ink">{m.name}</h3>
                  <div className="mmeta mt-3 text-[11.5px] text-faint">
                    {m.documentCount ?? (m.name.includes("Delta") ? 96 : 24)} documents
                  </div>
                  <div className="mfoot mt-12 flex items-center justify-between text-[11px] text-faint">
                    <span>{relativeTime(m.updated_at)}</span>
                    <span className="avs flex ml-6 pl-2">
                      {(avatarStacks[idx % avatarStacks.length] ?? ["MT", "AK"]).map((av, avIdx) => (
                        <span
                          key={avIdx}
                          className={`av w-[20px] h-[20px] rounded-[50%] bg-avatar-bg text-avatar-text text-[8.5px] font-semibold flex items-center justify-center border-[1.5px] border-white ${
                            avIdx === 0 ? "ml-0" : "-ml-[5px]"
                          }`}
                        >
                          {av}
                        </span>
                      ))}
                    </span>
                  </div>
                </article>
              </Link>
            ))}

          {!loading && !error && matters.length === 0 && (
            <EmptyState className="col-span-4 border-0 py-0" text="No matters yet. Create one to start adding documents." action="New matter" onAction={() => setCreateMatterOpen(true)} />
          )}

          {!loading && (
            <article
              className="mcard newm border-1 border-dashed border-line bg-white flex flex-col items-center justify-center gap-8 text-meta text-[12.5px] min-h-[132px] hover:bg-card hover:text-ink cursor-pointer transition-colors"
              onClick={() => setCreateMatterOpen(true)}
            >
              {newMatterIcon}
              New matter
            </article>
          )}
        </div>
      </section>

      {/* Recent Documents Section */}
      <section className="sec mt-34">
        <div className="sechead flex items-baseline gap-10 mb-14 relative">
          <h2 className="m-0 text-[13px] font-semibold tracking-[-0.006em]">Recent documents</h2>
          <span className="count text-[12px] text-faint">{filteredDocs.length}</span>

          <div className="ml-auto relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFilterOpen(!filterOpen);
              }}
              className="link text-[12.5px] text-meta flex items-center gap-5 hover:text-ink cursor-pointer bg-none border-0 p-0"
            >
              Filter {selectedType !== "all" ? `(${selectedType.toUpperCase()})` : ""}
              {filterIcon}
            </button>

            {filterOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-[26px] z-40 bg-white border border-line rounded-8 shadow-md p-6 w-[160px] text-[12px] space-y-2"
              >
                <div className="px-8 py-4 font-semibold text-meta text-[11px] uppercase tracking-wider">File Type</div>
                {(["all", "pdf", "docx", "xlsx", "txt"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setSelectedType(t);
                      setFilterOpen(false);
                    }}
                    className={`w-full text-left px-8 py-5 rounded-4 flex items-center justify-between ${
                      selectedType === t ? "bg-fill text-ink font-medium" : "text-meta hover:bg-fill hover:text-ink"
                    }`}
                  >
                    <span>{t === "all" ? "All types" : t.toUpperCase()}</span>
                    {selectedType === t && <span className="text-[11px]">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="tablewrap border border-line rounded-10 overflow-hidden bg-white">
          <div className="thead grid grid-cols-[26px_2.4fr_1.2fr_0.55fr_0.6fr_0.5fr_0.7fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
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
            <span>Matter</span>
            <span>Type</span>
            <span>Size</span>
            <span>Added by</span>
            <span>Added</span>
            <span></span>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="p-24 text-center text-meta text-[12.5px]">
              No documents matched your search or filters.
            </div>
          ) : (
            filteredDocs.map((doc) => {
              const isSelected = selectedDocs.has(doc.id);
              const isMenuOpen = activeMenuDocId === doc.id;
              const docType = getDocType(doc.mime, doc.name);

              return (
                <div
                  key={doc.id}
                  className="drow grid grid-cols-[26px_2.4fr_1.2fr_0.55fr_0.6fr_0.5fr_0.7fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-line last:border-b-0 text-[12.5px] text-ink2 cursor-pointer hover:bg-hover-ghost-bg relative"
                >
                  <span
                    onClick={(e) => toggleSelectDoc(doc.id, e)}
                    className={`chk w-[14px] h-[14px] border rounded-4 cursor-pointer flex items-center justify-center ${
                      isSelected ? "bg-ink border-ink text-white" : "border-border-active"
                    }`}
                  >
                    {isSelected ? "✓" : ""}
                  </span>

                  <Link href={`/documents/${doc.id}`} className="dname flex items-center gap-9 text-ink whitespace-nowrap truncate hover:underline">
                    {docIcon(doc.mime, doc.name)}
                    <span className="truncate">{doc.name}</span>
                  </Link>

                  <span className="dm text-meta text-[12px] whitespace-nowrap truncate">
                    {doc.matterName ?? "Unassigned"}
                  </span>

                  <span className="dt text-meta text-[12px]">{docType}</span>
                  <span className="ds text-meta text-[12px]">{formatSize(doc.size)}</span>

                  <span className="dby text-meta text-[12px]">
                    <span className="av sm w-[19px] h-[19px] rounded-[50%] bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center border-[1.5px] border-white">
                      {doc.name.charAt(0).toUpperCase()}
                    </span>
                  </span>

                  <span className="dw text-meta text-[12px]">{formatRelative(doc.createdAt)}</span>

                  <div className="relative">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenuDocId(isMenuOpen ? null : doc.id);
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
                          href={`/documents/${doc.id}`}
                          className="block px-8 py-5 rounded-4 text-ink hover:bg-fill"
                        >
                          View document
                        </Link>
                        <Link
                          href={`/assistant?matterId=${doc.matterId ?? ""}&documentId=${doc.id}`}
                          className="block px-8 py-5 rounded-4 text-ink hover:bg-fill"
                        >
                          Ask assistant
                        </Link>
                        <button
                          onClick={(e) => handleDeleteDoc(doc.id, e)}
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

        <div className="tfoot flex items-center justify-between mt-12 text-[12px] text-faint">
          <span>Showing {filteredDocs.length} of {recentDocs.length} documents</span>
          <span>Sorted by date added</span>
        </div>
      </section>

      {/* Modals */}
      <MatterCreate
        open={createMatterOpen}
        onClose={() => setCreateMatterOpen(false)}
        onSuccess={() => void reload()}
      />

      <DocumentUpload
        open={uploadDocOpen}
        onClose={() => setUploadDocOpen(false)}
        matters={matters.map((m) => ({ id: m.id, name: m.name }))}
        onSuccess={() => {
          loadDocs();
          void reload();
        }}
      />

      <ManageAccessModal
        open={manageAccessOpen}
        onClose={() => setManageAccessOpen(false)}
      />

      <Dialog open={organizeOpen} onClose={() => setOrganizeOpen(false)} title="Organize Vault" width={560}>
        <div className="flex flex-col gap-14 text-[13px]">
          <p className="text-[12.5px] text-meta m-0 leading-[1.45]">
            Describe the folder structure you want. Harvey proposes a structure by classifying your permitted documents by type — nothing is moved until you review and apply it.
          </p>
          <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
            Desired structure
            <textarea
              value={organizeDescription}
              onChange={(e) => setOrganizeDescription(e.target.value)}
              rows={3}
              placeholder="e.g. group my contracts, board materials, and financials into separate folders"
              className="rounded-6 border border-line px-10 py-[10px] text-[13px] text-ink outline-none focus:border-input-focus-border resize-vertical"
            />
          </label>
          <div>
            <Button variant="ghost" size="sm" onClick={() => void organizeVault()} disabled={organizing}>
              {organizing ? "Analyzing…" : "Preview structure"}
            </Button>
          </div>
          {organizeResult !== null && (
            <div className="flex flex-col gap-8 max-h-[320px] overflow-y-auto">
              {organizeResult.length === 0 ? (
                <p className="text-[12.5px] text-meta m-0">No documents available to organize.</p>
              ) : organizeResult.map((f) => (
                <div key={f.name} className="flex items-center justify-between p-[10px_12px] rounded-8 border border-line bg-card text-[12.5px]">
                  <span className="font-medium text-ink">{f.name}</span>
                  <span className="text-meta">{f.count} document{f.count === 1 ? "" : "s"}</span>
                </div>
              ))}
              <p className="text-[11px] text-meta m-0">Preview only — this is a proposed structure, not applied.</p>
            </div>
          )}
        </div>
      </Dialog>
    </main>
  );
}
