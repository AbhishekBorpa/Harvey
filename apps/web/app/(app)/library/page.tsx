"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@harvey/ui";

const searchIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="7.1" cy="7.1" r="4.4" />
    <path d="M10.4 10.4 13.2 13.2" />
  </svg>
);

const createIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
    <path d="M8 3.4v9.2M3.4 8h9.2" />
  </svg>
);

const filterIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 6.4 8 3.4l3 3M11 9.6 8 12.6l-3-3" />
  </svg>
);

const moreFiltersIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.6 4h10.8l-4.2 4.8v3.4l-2.4 1.2V8.8z" />
  </svg>
);

const dotsIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="5.5" cy="12" r="1.6" />
    <circle cx="12" cy="12" r="1.6" />
    <circle cx="18.5" cy="12" r="1.6" />
  </svg>
);

const promptIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.9 2.7 13.3 6.1 6.2 13.2l-3.5.7.7-3.5z" />
  </svg>
);

const playbookIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 3.4C6.9 2.4 5.4 2 3.8 2H2.6v9.6h1.6c1.4 0 2.8.4 3.8 1.4 1-1 2.4-1.4 3.8-1.4h1.6V2h-1.2c-1.6 0-3.1.4-4.2 1.4z" />
    <path d="M8 3.4v9.6" />
  </svg>
);

const templateIcon = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.8" />
    <path d="M2.6 6.4h10.8M6.4 2.6v10.8" />
  </svg>
);

const checkIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 8.5l3.5 3.5L13 4" />
  </svg>
);

export type ItemKind = "Prompt" | "Playbook" | "Template";

export interface LibraryItem {
  id: string;
  title: string;
  kind: ItemKind;
  desc: string;
  body: string;
  tags: string[];
  uses: number;
  updated: string;
  owner: string;
  isDb?: boolean;
}

const INITIAL_ITEMS: LibraryItem[] = [
  {
    id: "item-termination-review",
    title: "Termination clause review",
    kind: "Prompt",
    desc: "Review a draft agreement for termination rights, notice periods and cure provisions, and flag anything off-market.",
    body: `Review the attached draft agreement and analyze the termination provisions under Section [X]:
1. Identify all termination for cause events, notice periods, and mandatory cure windows.
2. Identify any termination for convenience provisions and associated termination fees or wind-down costs.
3. Compare notice requirements and cure thresholds against Delaware market standards.
4. Flag any unilateral or off-market termination triggers favoring the counterparty.`,
    tags: ["Litigation", "Contracts"],
    uses: 214,
    updated: "2 days ago",
    owner: "MT",
  },
  {
    id: "item-client-alert",
    title: "Client alert in house style",
    kind: "Prompt",
    desc: "Turn a judgment, filing or press release into a client alert following the firm's structure and tone.",
    body: `Draft a formal client alert based on the provided court opinion or regulatory action:
- Executive Summary: 2-3 sentences on what happened and why it matters.
- Background & Context: Brief factual and procedural history.
- Key Takeaways for General Counsel: Practical implications, immediate action items, and risk mitigation strategies.
- Tone: Authoritative, polished, concise, partner-ready.`,
    tags: ["Marketing"],
    uses: 168,
    updated: "5 days ago",
    owner: "AK",
  },
  {
    id: "item-diligence-summary",
    title: "Diligence summary by workstream",
    kind: "Prompt",
    desc: "Read a data room folder and produce a first-pass diligence summary grouped by workstream.",
    body: `Analyze the documents in the data room and compile a comprehensive diligence summary:
- Corporate Governance & Capitalization: Stockholder agreements, voting rights, capitalization caps.
- Material Contracts: Change of control, assignment without consent, most-favored-nation clauses.
- Employment & Labor: Executive retention, non-competes, change of control severance.
- Regulatory & Environmental: Outstanding compliance notices, citations, permits.`,
    tags: ["M&A"],
    uses: 96,
    updated: "1 week ago",
    owner: "MT",
  },
  {
    id: "item-deposition-prep",
    title: "Deposition prep pack",
    kind: "Playbook",
    desc: "Build a witness preparation pack from transcripts, pleadings and prior testimony.",
    body: `Generate an exhaustive deposition preparation pack for witness [Name]:
- Chronological Timeline: Verified factual matrix with document citations.
- Prior Inconsistent Statements: Identify discrepancies between declaration, interrogatory responses, and deposition testimony.
- Key Exhibits: Top 10 critical documents to review with anticipated examiner questions.
- Vulnerability Assessment: High-risk topics with suggested objection grounds and clarifying frameworks.`,
    tags: ["Litigation"],
    uses: 74,
    updated: "2 weeks ago",
    owner: "RS",
  },
  {
    id: "item-firm-contract-playbook",
    title: "Firm contract playbook",
    kind: "Playbook",
    desc: "The firm's standard positions on liability caps, indemnities, termination and governing law.",
    body: `Standard Firm Contract Negotiation Playbook:
- Limitation of Liability: Cap at 12 months fees paid or $1,000,000 (whichever is lower). Exclude gross negligence and willful misconduct only.
- Indemnification: Mutual IP infringement indemnity only; resist uncapped data privacy indemnities.
- Termination: 30 days written notice with 30-day cure window for material breach. No termination for convenience without mutual consent.
- Governing Law: Delaware law, exclusive venue in Court of Chancery.`,
    tags: ["Contracts", "M&A"],
    uses: 132,
    updated: "3 weeks ago",
    owner: "MT",
  },
  {
    id: "item-board-minutes-template",
    title: "Board minutes template",
    kind: "Template",
    desc: "Standard board minutes with resolutions and attendance in the firm's format.",
    body: `MINUTES OF A MEETING OF THE BOARD OF DIRECTORS OF [COMPANY NAME]
Held on [Date] at [Time] via teleconference.

PRESENT: [Director Names]
IN ATTENDANCE: [Counsel Names]

1. Call to Order and Approval of Agenda
2. Review and Approval of Prior Minutes
3. Financial Report & Q3 Operational Update
4. Resolution Approving Strategic Transaction [Agreement Name]
   RESOLVED: That the Corporation is authorized to execute and deliver...
5. Adjournment`,
    tags: ["Corporate"],
    uses: 41,
    updated: "1 month ago",
    owner: "AK",
  },
  {
    id: "item-nda-standard",
    title: "Mutual NDA standard form",
    kind: "Template",
    desc: "Standard two-way non-disclosure agreement with carve-outs for legal compulsion.",
    body: `MUTUAL NON-DISCLOSURE AGREEMENT
This Mutual Non-Disclosure Agreement is entered into as of [Date] by and between [Party A] and [Party B].
1. Confidential Information Definition & Exclusions
2. Non-Disclosure and Use Obligations
3. Compelled Disclosures and Notice Requirements
4. Term and Survival: 2 years from date of disclosure.`,
    tags: ["Contracts", "Corporate"],
    uses: 188,
    updated: "3 days ago",
    owner: "MT",
  },
  {
    id: "item-sec-comment-response",
    title: "SEC comment letter response framework",
    kind: "Playbook",
    desc: "Structured methodology for drafting and reviewing responses to SEC Division of Corporation Finance comments.",
    body: `Methodology for Responding to SEC Comment Letters:
- Restate Staff Comment in Bold Italics verbatim.
- State Company's Response clearly and directly.
- Cross-reference proposed disclosure amendments to Form 10-K / S-1.
- Provide supporting accounting or legal authority citations.`,
    tags: ["Regulatory", "Corporate"],
    uses: 53,
    updated: "4 weeks ago",
    owner: "RS",
  },
];

function getKindIcon(kind: ItemKind) {
  switch (kind) {
    case "Playbook":
      return playbookIcon;
    case "Template":
      return templateIcon;
    case "Prompt":
    default:
      return promptIcon;
  }
}

export default function LibraryPage() {
  const router = useRouter();

  // Core state
  const [items, setItems] = React.useState<LibraryItem[]>(INITIAL_ITEMS);
  const [tab, setTab] = React.useState<"All" | "Prompts" | "Playbooks" | "Templates">("All");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedPractice, setSelectedPractice] = React.useState<string>("All practice areas");
  const [selectedSort, setSelectedSort] = React.useState<string>("Most used");
  const [mineOnly, setMineOnly] = React.useState(false);

  // Dropdown states
  const [openPracticeDropdown, setOpenPracticeDropdown] = React.useState(false);
  const [openSortDropdown, setOpenSortDropdown] = React.useState(false);
  const [activeMenuId, setActiveMenuId] = React.useState<string | null>(null);

  // Modals
  const [selectedItemForView, setSelectedItemForView] = React.useState<LibraryItem | null>(null);
  const [showNewModal, setShowNewModal] = React.useState(false);
  const [copiedNotice, setCopiedNotice] = React.useState(false);

  // New Item Form State
  const [newTitle, setNewTitle] = React.useState("");
  const [newKind, setNewKind] = React.useState<ItemKind>("Prompt");
  const [newDesc, setNewDesc] = React.useState("");
  const [newBody, setNewBody] = React.useState("");
  const [newPractice, setNewPractice] = React.useState("Contracts");
  const [savingNew, setSavingNew] = React.useState(false);

  // Close dropdowns on outside click
  React.useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest(".popover-container") && !target.closest(".fbtn") && !target.closest(".dots")) {
        setOpenPracticeDropdown(false);
        setOpenSortDropdown(false);
        setActiveMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch real items from backend
  const loadLibrary = React.useCallback(async () => {
    try {
      const res = await fetch("/api/library", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const rows: Array<{
        id: string;
        kind: string;
        title: string;
        body: string;
        created_at?: string;
      }> = data.items ?? data.library_items ?? [];

      if (rows.length > 0) {
        const dbItems: LibraryItem[] = rows.map((r) => {
          let kindNormalized: ItemKind = "Prompt";
          const k = (r.kind || "").toLowerCase();
          if (k.includes("playbook")) kindNormalized = "Playbook";
          else if (k.includes("template")) kindNormalized = "Template";

          return {
            id: r.id,
            title: r.title,
            kind: kindNormalized,
            desc: r.body.slice(0, 120) + (r.body.length > 120 ? "…" : ""),
            body: r.body,
            tags: ["Firm Standard"],
            uses: 1,
            updated: "Recently",
            owner: "MT",
            isDb: true,
          };
        });

        setItems((prev) => {
          const nonDb = prev.filter((p) => !p.isDb);
          const merged = [...dbItems];
          for (const item of nonDb) {
            if (!merged.some((m) => m.id === item.id || m.title === item.title)) {
              merged.push(item);
            }
          }
          return merged;
        });
      }
    } catch {
      // keep initial items
    }
  }, []);

  React.useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  // Handle Create New Library Item
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;

    setSavingNew(true);
    const createdItem: LibraryItem = {
      id: "item-" + Date.now(),
      title: newTitle.trim(),
      kind: newKind,
      desc: newDesc.trim() || newBody.trim().slice(0, 110) + "…",
      body: newBody.trim(),
      tags: [newPractice],
      uses: 1,
      updated: "Just now",
      owner: "MT",
      isDb: true,
    };

    // Optimistic update
    setItems((prev) => [createdItem, ...prev]);

    try {
      await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: newKind.toLowerCase(),
          title: newTitle.trim(),
          body: newBody.trim(),
        }),
      });
    } catch {
      // optimistic addition persists
    } finally {
      setSavingNew(false);
      setShowNewModal(false);
      setNewTitle("");
      setNewDesc("");
      setNewBody("");
    }
  };

  // Handle Copy to clipboard
  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  // Handle Use in Assistant
  const handleUseInAssistant = (item: LibraryItem) => {
    router.push(`/assistant?prompt=${encodeURIComponent(item.body)}`);
  };

  // Handle Delete
  const handleDeleteItem = async (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setActiveMenuId(null);
    if (selectedItemForView?.id === id) setSelectedItemForView(null);

    try {
      await fetch(`/api/library/${id}`, { method: "DELETE" });
    } catch {
      // ignore
    }
  };

  // Filtered Items
  const filteredItems = React.useMemo(() => {
    return items.filter((item) => {
      // Tab filter
      if (tab === "Prompts" && item.kind !== "Prompt") return false;
      if (tab === "Playbooks" && item.kind !== "Playbook") return false;
      if (tab === "Templates" && item.kind !== "Template") return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          item.title.toLowerCase().includes(q) ||
          item.desc.toLowerCase().includes(q) ||
          item.body.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q));
        if (!matches) return false;
      }

      // Practice area filter
      if (selectedPractice !== "All practice areas") {
        if (!item.tags.includes(selectedPractice)) return false;
      }

      // Mine only
      if (mineOnly && item.owner !== "MT") {
        return false;
      }

      return true;
    }).sort((a, b) => {
      if (selectedSort === "Most used") return b.uses - a.uses;
      if (selectedSort === "Alphabetical (A-Z)") return a.title.localeCompare(b.title);
      return 0; // default order
    });
  }, [items, tab, searchQuery, selectedPractice, mineOnly, selectedSort]);

  // Dynamic counts for tabs
  const tabCounts = React.useMemo(() => {
    return {
      All: items.length,
      Prompts: items.filter((i) => i.kind === "Prompt").length,
      Playbooks: items.filter((i) => i.kind === "Playbook").length,
      Templates: items.filter((i) => i.kind === "Template").length,
    };
  }, [items]);

  const allPracticeAreas = Array.from(
    new Set([
      "All practice areas",
      "Litigation",
      "Contracts",
      "M&A",
      "Marketing",
      "Corporate",
      "Regulatory",
      "Tax",
    ])
  );

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_44px_32px]">
      {/* Head */}
      <div className="head flex items-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Library
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Saved prompts, playbooks and templates your firm reuses
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[250px] max-w-full focus-within:ring-1 focus-within:ring-ink2">
            {searchIcon}
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search library"
              aria-label="Search library"
              className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink placeholder-[#8F8C85]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-faint hover:text-ink text-[12px] p-2 leading-none"
                title="Clear search"
              >
                ×
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-[#26241F] transition-colors"
          >
            {createIcon}
            New
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs flex items-center gap-2 mt-22 border-b border-line">
        {(["All", "Prompts", "Playbooks", "Templates"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`tab h-[34px] px-12 text-[12.5px] mb-[-1px] border-b-[1.5px] transition-colors ${
              tab === t
                ? "on font-medium text-ink border-b-ink"
                : "text-meta border-transparent hover:text-ink"
            }`}
          >
            {t} <span className="n text-[11px] text-faint ml-5">{tabCounts[t]}</span>
          </button>
        ))}
      </div>

      {/* Filters row */}
      <div className="filters flex items-center flex-wrap gap-8 mt-14 relative">
        {/* Practice area filter */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpenPracticeDropdown(!openPracticeDropdown);
              setOpenSortDropdown(false);
            }}
            className={`fbtn flex items-center gap-7 h-[30px] px-10 border rounded-8 text-[12.5px] transition-colors ${
              selectedPractice !== "All practice areas" || openPracticeDropdown
                ? "bg-fill border-[#E2E1DE] text-ink"
                : "bg-white border-line text-ink hover:bg-[#FCFCFB] hover:border-[#E2E1DE]"
            }`}
          >
            {selectedPractice}
            {filterIcon}
          </button>

          {openPracticeDropdown && (
            <div className="popover-container absolute left-0 top-[34px] w-[200px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4 z-40 text-[12.5px]">
              {allPracticeAreas.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setSelectedPractice(p);
                    setOpenPracticeDropdown(false);
                  }}
                  className={`w-full text-left px-12 py-6 flex items-center justify-between text-ink hover:bg-[#F6F5F4] ${
                    selectedPractice === p ? "font-semibold bg-[#F6F5F4]" : ""
                  }`}
                >
                  <span>{p}</span>
                  {selectedPractice === p && checkIcon}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Most used / Sort filter */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpenSortDropdown(!openSortDropdown);
              setOpenPracticeDropdown(false);
            }}
            className={`fbtn flex items-center gap-7 h-[30px] px-10 border rounded-8 text-[12.5px] transition-colors ${
              selectedSort !== "Most used" || openSortDropdown
                ? "bg-fill border-[#E2E1DE] text-ink"
                : "bg-white border-line text-ink hover:bg-[#FCFCFB] hover:border-[#E2E1DE]"
            }`}
          >
            {selectedSort}
            {filterIcon}
          </button>

          {openSortDropdown && (
            <div className="popover-container absolute left-0 top-[34px] w-[180px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4 z-40 text-[12.5px]">
              {["Most used", "Recently updated", "Alphabetical (A-Z)"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSelectedSort(s);
                    setOpenSortDropdown(false);
                  }}
                  className={`w-full text-left px-12 py-6 flex items-center justify-between text-ink hover:bg-[#F6F5F4] ${
                    selectedSort === s ? "font-semibold bg-[#F6F5F4]" : ""
                  }`}
                >
                  <span>{s}</span>
                  {selectedSort === s && checkIcon}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Mine only toggle */}
        <button
          type="button"
          onClick={() => setMineOnly(!mineOnly)}
          className={`fbtn flex items-center gap-7 h-[30px] px-10 border rounded-8 text-[12.5px] transition-colors ${
            mineOnly
              ? "bg-fill border-[#E2E1DE] text-ink font-medium"
              : "bg-white border-line text-ink hover:bg-[#FCFCFB] hover:border-[#E2E1DE]"
          }`}
        >
          {moreFiltersIcon}
          Mine only
        </button>

        {/* Reset filters */}
        {(selectedPractice !== "All practice areas" ||
          selectedSort !== "Most used" ||
          mineOnly ||
          searchQuery) && (
          <button
            type="button"
            onClick={() => {
              setSelectedPractice("All practice areas");
              setSelectedSort("Most used");
              setMineOnly(false);
              setSearchQuery("");
            }}
            className="text-[12px] text-meta hover:text-ink underline ml-4"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Zero results empty state */}
      {filteredItems.length === 0 && (
        <div className="mt-48 flex flex-col items-center justify-center text-center p-32 border border-line rounded-10 bg-[#FAFAF9]">
          <p className="text-[13.5px] text-ink2 m-0">No library items found matching your filters.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedPractice("All practice areas");
              setSelectedSort("Most used");
              setMineOnly(false);
              setSearchQuery("");
              setTab("All");
            }}
            className="mt-12 text-[12.5px] font-medium text-ink bg-white border border-line rounded-6 px-12 py-6 hover:bg-[#FCFCFB]"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-16 mt-18">
        {filteredItems.map((item) => {
          const isMenuOpen = activeMenuId === item.id;

          return (
            <article
              key={item.id}
              onClick={() => setSelectedItemForView(item)}
              className="lcard border border-line rounded-10 p-[15px_16px_13px] bg-white flex flex-col cursor-pointer hover:bg-card hover:border-[#E2E1DE] transition-all duration-120 relative"
            >
              <div className="ltop flex items-center gap-8">
                <span className="lic w-[26px] h-[26px] rounded-7 bg-fill flex items-center justify-center text-ink2 shrink-0">
                  {getKindIcon(item.kind)}
                </span>
                <span className="kind text-[10.5px] font-medium text-meta bg-fill rounded-4 px-6 py-[1px]">
                  {item.kind}
                </span>

                <div className="ml-auto relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMenuId(isMenuOpen ? null : item.id);
                    }}
                    className={`dots w-[24px] h-[24px] rounded-6 flex items-center justify-center text-faint hover:bg-fill hover:text-ink2 transition-colors ${
                      isMenuOpen ? "bg-fill text-ink2" : ""
                    }`}
                    aria-label="More"
                  >
                    {dotsIcon}
                  </button>

                  {isMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="popover-container absolute right-0 top-[28px] w-[170px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4 z-40 text-[12.5px]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveMenuId(null);
                          handleUseInAssistant(item);
                        }}
                        className="w-full text-left px-12 py-6 text-ink hover:bg-[#F6F5F4] flex items-center gap-8"
                      >
                        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M13.6 9.4a1.8 1.8 0 0 1-1.8 1.8H5L2.6 13.4V4.4a1.8 1.8 0 0 1 1.8-1.8h7.4a1.8 1.8 0 0 1 1.8 1.8z" />
                        </svg>
                        Use in Assistant
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveMenuId(null);
                          handleCopy(item.body);
                        }}
                        className="w-full text-left px-12 py-6 text-ink hover:bg-[#F6F5F4] flex items-center gap-8"
                      >
                        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="5.6" y="5.6" width="8" height="8" rx="1.6" />
                          <path d="M10.4 3.4H4a1.6 1.6 0 0 0-1.6 1.6v6.4" />
                        </svg>
                        Copy prompt
                      </button>
                      <div className="my-4 border-t border-line" />
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        className="w-full text-left px-12 py-6 text-red hover:bg-[#FFF5F5] flex items-center gap-8"
                      >
                        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M2.5 4h11M5.5 4V2.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V4M6.5 7v5M9.5 7v5M4 4l.8 9.5a1.5 1.5 0 0 0 1.5 1.4h3.4a1.5 1.5 0 0 0 1.5-1.4L12 4"/>
                        </svg>
                        Delete item
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <h3 className="mt-11 m-0 text-[13px] font-semibold tracking-[-0.012em] text-ink">
                {item.title}
              </h3>
              <p className="mt-5 text-[12px] leading-[1.5] text-meta line-clamp-2">
                {item.desc}
              </p>

              <div className="tags flex flex-wrap gap-5 mt-10">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="tg text-[10.5px] text-meta border border-line rounded-4 px-6 py-[1px] bg-white"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="lfoot mt-auto pt-12 flex items-center gap-8 text-[11.5px] text-faint">
                <span className="av w-[19px] h-[19px] rounded-full bg-[#EFEDEA] text-[#6E6C68] text-[8px] font-semibold flex items-center justify-center">
                  {item.owner}
                </span>
                <span>{item.uses} uses</span>
                <span className="upd ml-auto">{item.updated}</span>
              </div>
            </article>
          );
        })}
      </div>

      {/* Item Detail / Preview Modal */}
      <Dialog
        open={Boolean(selectedItemForView)}
        onClose={() => setSelectedItemForView(null)}
        title={selectedItemForView?.title || "Library Item"}
        width={680}
      >
        {selectedItemForView && (
          <div className="flex flex-col gap-16 mt-8">
            <div className="flex items-center gap-10">
              <span className="text-[11px] font-semibold text-meta bg-fill rounded-4 px-8 py-2">
                {selectedItemForView.kind}
              </span>
              <div className="flex items-center gap-6">
                {selectedItemForView.tags.map((tg) => (
                  <span key={tg} className="text-[11px] text-meta border border-line rounded-4 px-6 py-1">
                    {tg}
                  </span>
                ))}
              </div>
              <span className="ml-auto text-[11.5px] text-faint">
                {selectedItemForView.uses} uses • Published by {selectedItemForView.owner}
              </span>
            </div>

            <div>
              <p className="text-[13px] text-meta m-0 leading-[1.5]">
                {selectedItemForView.desc}
              </p>
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold uppercase tracking-wider text-faint mb-6">
                Prompt / Instructions Template
              </label>
              <div className="p-14 bg-[#FAF9F7] border border-line rounded-8 text-[13px] font-mono leading-[1.6] text-ink whitespace-pre-wrap select-all max-h-[300px] overflow-y-auto">
                {selectedItemForView.body}
              </div>
            </div>

            <div className="flex items-center justify-between pt-16 border-t border-line">
              <button
                type="button"
                onClick={() => handleCopy(selectedItemForView.body)}
                className="h-[32px] px-12 border border-line rounded-6 text-[12.5px] text-ink hover:bg-[#F6F5F4] flex items-center gap-6 transition-colors"
              >
                {copiedNotice ? checkIcon : (
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
                    <rect x="5.6" y="5.6" width="8" height="8" rx="1.6" />
                    <path d="M10.4 3.4H4a1.6 1.6 0 0 0-1.6 1.6v6.4" />
                  </svg>
                )}
                {copiedNotice ? "Copied to clipboard!" : "Copy prompt text"}
              </button>

              <div className="flex items-center gap-8">
                <button
                  type="button"
                  onClick={() => setSelectedItemForView(null)}
                  className="h-[32px] px-12 border border-line rounded-6 text-[12.5px] text-ink2 hover:bg-[#F6F5F4]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleUseInAssistant(selectedItemForView)}
                  className="h-[32px] px-14 rounded-6 bg-ink text-white text-[12.5px] font-medium hover:bg-[#26241F] flex items-center gap-6"
                >
                  <svg width="13" height="13" viewBox="0 0 16 16" stroke="#fff" strokeWidth="1.25" strokeLinecap="round">
                    <path d="M8 4.5v7M4.5 8h7M5.6 5.6l4.8 4.8M10.4 5.6 5.6 10.4" />
                  </svg>
                  Use in Assistant
                </button>
              </div>
            </div>
          </div>
        )}
      </Dialog>

      {/* New Library Item Modal */}
      <Dialog
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        title="Add to Firm Library"
        width={600}
      >
        <form onSubmit={handleCreateSubmit} className="flex flex-col gap-14 mt-8">
          <div>
            <label className="block text-[12px] font-medium text-ink2 mb-4">Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Executive Employment Agreement Checklist"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full h-[34px] px-10 border border-line rounded-8 text-[13px] text-ink focus:outline-none focus:border-ink2"
            />
          </div>

          <div className="grid grid-cols-2 gap-12">
            <div>
              <label className="block text-[12px] font-medium text-ink2 mb-4">Kind</label>
              <select
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as ItemKind)}
                className="w-full h-[34px] px-8 border border-line rounded-8 text-[13px] text-ink bg-white focus:outline-none focus:border-ink2"
              >
                <option value="Prompt">Prompt</option>
                <option value="Playbook">Playbook</option>
                <option value="Template">Template</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-ink2 mb-4">Practice Area</label>
              <select
                value={newPractice}
                onChange={(e) => setNewPractice(e.target.value)}
                className="w-full h-[34px] px-8 border border-line rounded-8 text-[13px] text-ink bg-white focus:outline-none focus:border-ink2"
              >
                <option value="Contracts">Contracts</option>
                <option value="Corporate">Corporate</option>
                <option value="Litigation">Litigation</option>
                <option value="M&A">M&A</option>
                <option value="Marketing">Marketing</option>
                <option value="Regulatory">Regulatory</option>
                <option value="Tax">Tax</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ink2 mb-4">Short Description (optional)</label>
            <input
              type="text"
              placeholder="Brief summary displayed on the card..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full h-[34px] px-10 border border-line rounded-8 text-[13px] text-ink focus:outline-none focus:border-ink2"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ink2 mb-4">Prompt / Template Content</label>
            <textarea
              required
              rows={6}
              placeholder="Enter the full instructions, prompt structure, or template text..."
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              className="w-full p-10 border border-line rounded-8 text-[13px] font-mono leading-[1.5] text-ink focus:outline-none focus:border-ink2 resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-8 pt-14 border-t border-line">
            <button
              type="button"
              onClick={() => setShowNewModal(false)}
              className="h-[32px] px-12 border border-line rounded-6 text-[12.5px] text-ink2 hover:bg-[#F6F5F4]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newTitle.trim() || !newBody.trim() || savingNew}
              className="h-[32px] px-14 rounded-6 bg-ink text-white text-[12.5px] font-medium hover:bg-[#26241F] disabled:opacity-50"
            >
              {savingNew ? "Saving..." : "Save to library"}
            </button>
          </div>
        </form>
      </Dialog>
    </main>
  );
}
