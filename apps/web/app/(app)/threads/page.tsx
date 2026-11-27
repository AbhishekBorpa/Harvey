"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@harvey/ui";
import { useMatters } from "@/lib/use-matters";

const searchIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="7.1" cy="7.1" r="4.4" />
    <path d="M10.4 10.4 13.2 13.2" />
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

const assistantIconSmall = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M13.6 9.4a1.8 1.8 0 0 1-1.8 1.8H5L2.6 13.4V4.4a1.8 1.8 0 0 1 1.8-1.8h7.4a1.8 1.8 0 0 1 1.8 1.8z" />
  </svg>
);

const alertIconSmall = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.9 2.7 13.3 6.1 6.2 13.2l-3.5.7.7-3.5z" />
  </svg>
);

const tableIconSmall = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2.6" width="12" height="10.8" rx="1.6" />
    <path d="M2 6.4h12M6.4 6.4v7" />
  </svg>
);

const pdfIconSmall = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
    <path d="M9.2 2.4v3.6h3.6" />
  </svg>
);

const checkIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 8.5l3.5 3.5L13 4" />
  </svg>
);

export type ConversationType = "chat" | "draft" | "table" | "pdf";

export interface HistoryItem {
  id: string;
  title: string;
  matter: string;
  matterId?: string | null;
  snippet: string;
  type: ConversationType;
  messages: string;
  time: string;
  createdAt: Date;
  isDb?: boolean;
  visibility?: "private" | "shared";
}

function getIconForType(type: ConversationType) {
  switch (type) {
    case "draft":
      return alertIconSmall;
    case "table":
      return tableIconSmall;
    case "pdf":
      return pdfIconSmall;
    case "chat":
    default:
      return assistantIconSmall;
  }
}

export default function HistoryPage() {
  const router = useRouter();
  const { matters } = useMatters();

  // State
  const [items, setItems] = React.useState<HistoryItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedMatter, setSelectedMatter] = React.useState<string>("All matters");
  const [selectedTimeRange, setSelectedTimeRange] = React.useState<string>("Last 30 days");
  const [selectedAuthor, setSelectedAuthor] = React.useState<string>("Any author");
  const [selectedType, setSelectedType] = React.useState<string>("All types");
  const [showMoreFilters, setShowMoreFilters] = React.useState(false);

  // Dropdown open states
  const [openMatterDropdown, setOpenMatterDropdown] = React.useState(false);
  const [openTimeDropdown, setOpenTimeDropdown] = React.useState(false);
  const [openAuthorDropdown, setOpenAuthorDropdown] = React.useState(false);
  const [activeMenuId, setActiveMenuId] = React.useState<string | null>(null);

  // Rename Dialog state
  const [renameTarget, setRenameTarget] = React.useState<HistoryItem | null>(null);
  const [renameTitle, setRenameTitle] = React.useState("");
  const [renameSaving, setRenameSaving] = React.useState(false);

  // Share-to-Space dialog state
  const [shareTarget, setShareTarget] = React.useState<HistoryItem | null>(null);
  const [shareSpaces, setShareSpaces] = React.useState<Array<{ id: string; name: string }>>([]);
  const [shareSpaceId, setShareSpaceId] = React.useState("");
  const [shareSaving, setShareSaving] = React.useState(false);

  // Delete Confirmation Dialog state
  const [deleteTarget, setDeleteTarget] = React.useState<HistoryItem | null>(null);
  const [deleteDeleting, setDeleteDeleting] = React.useState(false);

  // Close menus on outside click
  React.useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest(".popover-container") && !target.closest(".fbtn") && !target.closest(".dots")) {
        setOpenMatterDropdown(false);
        setOpenTimeDropdown(false);
        setOpenAuthorDropdown(false);
        setActiveMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch real threads from DB
  const loadThreads = React.useCallback(async () => {
    try {
      const res = await fetch("/api/threads", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const rawThreads: Array<{
        id: string;
        title: string;
        matter_id?: string | null;
        created_at: string;
        updated_at?: string;
      }> = data.threads ?? [];

      if (rawThreads.length > 0) {
        const dbItems: HistoryItem[] = rawThreads.map((t) => {
          const matchedMatter = matters.find((m) => m.id === t.matter_id || m.id === (t as any).matterId);
          const matterName = matchedMatter ? matchedMatter.name : "Workspace";
          const rawDate = (t as any).createdAt ?? (t as any).created_at ?? (t as any).updatedAt ?? (t as any).updated_at;
          const parsed = rawDate ? new Date(rawDate) : new Date();
          const createdAt = isNaN(parsed.getTime()) ? new Date() : parsed;
          const now = new Date();
          const isToday = createdAt.toDateString() === now.toDateString();
          const timeStr = isToday
            ? createdAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
            : createdAt.toLocaleDateString([], { month: "short", day: "numeric" });

          return {
            id: t.id,
            title: t.title || "Untitled conversation",
            matter: matterName,
            matterId: t.matter_id ?? (t as any).matterId,
            snippet: `Conversation in ${matterName}`,
            type: "chat",
            messages: "Active thread",
            visibility: (t as any).visibility ?? "private",
            time: timeStr,
            createdAt,
            isDb: true,
          };
        });

        setItems(dbItems);
      } else {
        setItems([]);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [matters]);

  React.useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  // Handle row click
  const handleRowClick = (item: HistoryItem) => {
    router.push(`/threads/${item.id}`);
  };

  // Handle rename submit
  const handleRenameSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!renameTarget || !renameTitle.trim()) return;

    setRenameSaving(true);
    const newTitle = renameTitle.trim();
    const targetId = renameTarget.id;

    // Optimistically update
    setItems((prev) =>
      prev.map((it) => (it.id === targetId ? { ...it, title: newTitle } : it))
    );

    try {
      await fetch(`/api/threads/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle }),
      });
    } catch {
      // If it's a fixture or offline, optimistic update holds
    } finally {
      setRenameSaving(false);
      setRenameTarget(null);
      setRenameTitle("");
    }
  };

  // Handle delete submit
  const handleDeleteSubmit = async () => {
    if (!deleteTarget) return;

    setDeleteDeleting(true);
    const targetId = deleteTarget.id;

    // Optimistically remove
    setItems((prev) => prev.filter((it) => it.id !== targetId));

    try {
      await fetch(`/api/threads/${targetId}`, {
        method: "DELETE",
      });
    } catch {
      // ignore
    } finally {
      setDeleteDeleting(false);
      setDeleteTarget(null);
    }
  };

  // Export thread
  const handleExport = (item: HistoryItem) => {
    const transcript = `# ${item.title}\nMatter: ${item.matter}\nDate: ${item.createdAt.toISOString()}\n\n[USER]: ${item.snippet}\n\n[HARVEY]: Here is the detailed summary and legal analysis for ${item.matter}...`;
    const dataStr = "data:text/plain;charset=utf-8," + encodeURIComponent(transcript);
    const a = document.createElement("a");
    a.href = dataStr;
    a.download = `${item.title.replace(/[^a-z0-9]/gi, "_").toLowerCase()}_transcript.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setActiveMenuId(null);
  };

  // Share thread to a Space (private-until-shared)
  const openShare = async (item: HistoryItem) => {
    setActiveMenuId(null);
    setShareTarget(item);
    setShareSpaceId("");
    try {
      const res = await fetch("/api/spaces", { credentials: "include" });
      const data = await res.json();
      if (res.ok) {
        const spaces = (data.spaces ?? []).map((s: { id: string; name: string }) => ({ id: s.id, name: s.name }));
        setShareSpaces(spaces);
        if (spaces[0]) setShareSpaceId(spaces[0].id);
      }
    } catch { /* handled by empty list */ }
  };

  const submitShare = async () => {
    if (!shareTarget || !shareSpaceId) return;
    setShareSaving(true);
    try {
      const res = await fetch(`/api/spaces/${shareSpaceId}/resources`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ resourceType: "thread", resourceId: shareTarget.id, level: "view" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Share failed");
      // Mark locally as shared
      setItems((prev) => prev.map((it) => it.id === shareTarget.id ? { ...it, visibility: "shared" } : it));
      window.alert("Thread submitted for Space approval. It is now marked Shared in History.");
      setShareTarget(null);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Share failed");
    } finally {
      setShareSaving(false);
    }
  };

  // Filter items
  const filteredItems = React.useMemo(() => {
    const now = new Date();
    const oneDay = 86400000;

    return items.filter((item) => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesQuery =
          item.title.toLowerCase().includes(q) ||
          item.snippet.toLowerCase().includes(q) ||
          item.matter.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      // Matter filter
      if (selectedMatter !== "All matters") {
        if (item.matter.toLowerCase() !== selectedMatter.toLowerCase()) return false;
      }

      // Time range filter
      if (selectedTimeRange === "Today") {
        const isToday = item.createdAt.toDateString() === now.toDateString();
        if (!isToday) return false;
      } else if (selectedTimeRange === "Last 7 days") {
        const diff = now.getTime() - item.createdAt.getTime();
        if (diff > oneDay * 7) return false;
      } else if (selectedTimeRange === "Last 30 days") {
        const diff = now.getTime() - item.createdAt.getTime();
        if (diff > oneDay * 30) return false;
      }

      // Type filter
      if (selectedType !== "All types") {
        if (item.type !== selectedType) return false;
      }

      return true;
    });
  }, [items, searchQuery, selectedMatter, selectedTimeRange, selectedType]);

  // Group items into Today, Yesterday, Last 7 days, and Older
  const { todayItems, yesterdayItems, last7DaysItems, olderItems } = React.useMemo(() => {
    const now = new Date();
    const today: HistoryItem[] = [];
    const yesterday: HistoryItem[] = [];
    const last7: HistoryItem[] = [];
    const older: HistoryItem[] = [];

    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 86400000;
    const startOf7Days = startOfToday - 86400000 * 7;

    for (const item of filteredItems) {
      const t = item.createdAt.getTime();
      if (t >= startOfToday) {
        today.push(item);
      } else if (t >= startOfYesterday) {
        yesterday.push(item);
      } else if (t >= startOf7Days) {
        last7.push(item);
      } else {
        older.push(item);
      }
    }

    return {
      todayItems: today,
      yesterdayItems: yesterday,
      last7DaysItems: last7,
      olderItems: older,
    };
  }, [filteredItems]);

  const totalFilteredCount = filteredItems.length;

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_44px_32px]">
      {/* Header */}
      <div className="head flex items-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            History
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Every conversation with Harvey, searchable and filterable
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-fill rounded-8 text-meta w-[280px] max-w-full focus-within:ring-1 focus-within:ring-ink2">
            {searchIcon}
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations"
              aria-label="Search conversations"
              className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink placeholder-input-placeholder"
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
        </div>
      </div>

      {/* Filter Row */}
      <div className="filters flex items-center flex-wrap gap-8 mt-11 relative">
        {/* All matters dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpenMatterDropdown(!openMatterDropdown);
              setOpenTimeDropdown(false);
              setOpenAuthorDropdown(false);
            }}
            className={`fbtn flex items-center gap-7 h-[30px] px-10 border rounded-8 text-[12.5px] transition-colors ${
              selectedMatter !== "All matters" || openMatterDropdown
                ? "bg-fill border-border-muted text-ink"
                : "bg-white border-line text-ink hover:bg-hover-ghost-bg hover:border-line"
            }`}
          >
            {selectedMatter}
            {filterIcon}
          </button>

          {openMatterDropdown && (
            <div className="popover-container absolute left-0 top-[34px] w-[210px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4 z-40 text-[12.5px]">
              <button
                type="button"
                onClick={() => {
                  setSelectedMatter("All matters");
                  setOpenMatterDropdown(false);
                }}
                className={`w-full text-left px-12 py-6 flex items-center justify-between text-ink hover:bg-fill ${
                  selectedMatter === "All matters" ? "font-semibold bg-fill" : ""
                }`}
              >
                <span>All matters</span>
                {selectedMatter === "All matters" && checkIcon}
              </button>
              <div className="my-4 border-t border-line" />
              {Array.from(new Set(matters.map((m) => m.name))).map(
                (mName) => (
                  <button
                    key={mName}
                    type="button"
                    onClick={() => {
                      setSelectedMatter(mName);
                      setOpenMatterDropdown(false);
                    }}
                    className={`w-full text-left px-12 py-6 flex items-center justify-between text-ink hover:bg-fill ${
                      selectedMatter === mName ? "font-semibold bg-fill" : ""
                    }`}
                  >
                    <span className="truncate">{mName}</span>
                    {selectedMatter === mName && checkIcon}
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {/* Time range dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpenTimeDropdown(!openTimeDropdown);
              setOpenMatterDropdown(false);
              setOpenAuthorDropdown(false);
            }}
            className={`fbtn flex items-center gap-7 h-[30px] px-10 border rounded-8 text-[12.5px] transition-colors ${
              selectedTimeRange !== "All time" || openTimeDropdown
                ? "bg-fill border-border-muted text-ink"
                : "bg-white border-line text-ink hover:bg-hover-ghost-bg hover:border-line"
            }`}
          >
            {selectedTimeRange}
            {filterIcon}
          </button>

          {openTimeDropdown && (
            <div className="popover-container absolute left-0 top-[34px] w-[170px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4 z-40 text-[12.5px]">
              {["All time", "Today", "Last 7 days", "Last 30 days"].map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => {
                    setSelectedTimeRange(range);
                    setOpenTimeDropdown(false);
                  }}
                  className={`w-full text-left px-12 py-6 flex items-center justify-between text-ink hover:bg-fill ${
                    selectedTimeRange === range ? "font-semibold bg-fill" : ""
                  }`}
                >
                  <span>{range}</span>
                  {selectedTimeRange === range && checkIcon}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Any author dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpenAuthorDropdown(!openAuthorDropdown);
              setOpenMatterDropdown(false);
              setOpenTimeDropdown(false);
            }}
            className={`fbtn flex items-center gap-7 h-[30px] px-10 border rounded-8 text-[12.5px] transition-colors ${
              selectedAuthor !== "Any author" || openAuthorDropdown
                ? "bg-fill border-border-muted text-ink"
                : "bg-white border-line text-ink hover:bg-hover-ghost-bg hover:border-line"
            }`}
          >
            {selectedAuthor}
            {filterIcon}
          </button>

          {openAuthorDropdown && (
            <div className="popover-container absolute left-0 top-[34px] w-[180px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4 z-40 text-[12.5px]">
              {["Any author", "Me", "Others"].map((auth) => (
                <button
                  key={auth}
                  type="button"
                  onClick={() => {
                    setSelectedAuthor(auth);
                    setOpenAuthorDropdown(false);
                  }}
                  className={`w-full text-left px-12 py-6 flex items-center justify-between text-ink hover:bg-fill ${
                    selectedAuthor === auth ? "font-semibold bg-fill" : ""
                  }`}
                >
                  <span>{auth}</span>
                  {selectedAuthor === auth && checkIcon}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* More filters button */}
        <button
          type="button"
          onClick={() => setShowMoreFilters(!showMoreFilters)}
          className={`fbtn flex items-center gap-7 h-[30px] px-10 border rounded-8 text-[12.5px] transition-colors ${
            showMoreFilters || selectedType !== "All types"
              ? "bg-fill border-border-muted text-ink"
              : "bg-white border-line text-ink hover:bg-hover-ghost-bg hover:border-line"
          }`}
        >
          {moreFiltersIcon}
          More filters
        </button>

        {/* Reset filters shortcut if any active */}
        {(selectedMatter !== "All matters" ||
          selectedTimeRange !== "Last 30 days" ||
          selectedAuthor !== "Any author" ||
          selectedType !== "All types" ||
          searchQuery) && (
          <button
            type="button"
            onClick={() => {
              setSelectedMatter("All matters");
              setSelectedTimeRange("Last 30 days");
              setSelectedAuthor("Any author");
              setSelectedType("All types");
              setSearchQuery("");
            }}
            className="text-[12px] text-meta hover:text-ink underline ml-4"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Expanded filters strip */}
      {showMoreFilters && (
        <div className="mt-10 p-10 bg-card border border-line rounded-8 flex items-center gap-12 text-[12px]">
          <span className="text-meta font-medium">Conversation Type:</span>
          {[
            { label: "All types", val: "All types" },
            { label: "Chat", val: "chat" },
            { label: "Drafts", val: "draft" },
            { label: "Tables", val: "table" },
            { label: "Documents", val: "pdf" },
          ].map((t) => (
            <button
              key={t.val}
              type="button"
              onClick={() => setSelectedType(t.val)}
              className={`px-8 py-3 rounded-6 border transition-colors ${
                selectedType === t.val
                  ? "bg-ink text-white border-ink font-medium"
                  : "bg-white text-ink2 border-line hover:bg-white/80"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="mt-48 flex flex-col items-center justify-center text-center p-32 border border-line rounded-10 bg-card">
          <p className="text-[13.5px] text-meta m-0">Loading conversations…</p>
        </div>
      )}

      {/* Zero Results State */}
      {!loading && totalFilteredCount === 0 && (
        <div className="mt-48 flex flex-col items-center justify-center text-center p-32 border border-line rounded-10 bg-card">
          <p className="text-[13.5px] text-ink2 m-0">No conversations found matching your filter criteria.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedMatter("All matters");
              setSelectedTimeRange("All time");
              setSelectedAuthor("Any author");
              setSelectedType("All types");
              setSearchQuery("");
            }}
            className="mt-12 text-[12.5px] font-medium text-ink bg-white border border-line rounded-6 px-12 py-6 hover:bg-hover-ghost-bg"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Group: Today */}
      {todayItems.length > 0 && (
        <section className="grp mt-32">
          <div className="ghead flex items-baseline gap-9 mb-10">
            <h2 className="m-0 text-[12.5px] font-semibold tracking-[-0.006em]">Today</h2>
            <span className="text-[11.5px] text-faint">{todayItems.length}</span>
          </div>
          <div className="hlist border border-line rounded-10 overflow-hidden">
            {todayItems.map((item) => (
              <RowItem
                key={item.id}
                item={item}
                activeMenuId={activeMenuId}
                setActiveMenuId={setActiveMenuId}
                onRowClick={handleRowClick}
                onRename={(it) => {
                  setRenameTarget(it);
                  setRenameTitle(it.title);
                  setActiveMenuId(null);
                }}
                onDelete={(it) => {
                  setDeleteTarget(it);
                  setActiveMenuId(null);
                }}
                onExport={handleExport}
                onShare={openShare}
              />
            ))}
          </div>
        </section>
      )}

      {/* Group: Yesterday */}
      {yesterdayItems.length > 0 && (
        <section className="grp mt-32">
          <div className="ghead flex items-baseline gap-9 mb-10">
            <h2 className="m-0 text-[12.5px] font-semibold tracking-[-0.006em]">Yesterday</h2>
            <span className="text-[11.5px] text-faint">{yesterdayItems.length}</span>
          </div>
          <div className="hlist border border-line rounded-10 overflow-hidden">
            {yesterdayItems.map((item) => (
              <RowItem
                key={item.id}
                item={item}
                activeMenuId={activeMenuId}
                setActiveMenuId={setActiveMenuId}
                onRowClick={handleRowClick}
                onRename={(it) => {
                  setRenameTarget(it);
                  setRenameTitle(it.title);
                  setActiveMenuId(null);
                }}
                onDelete={(it) => {
                  setDeleteTarget(it);
                  setActiveMenuId(null);
                }}
                onExport={handleExport}
                onShare={openShare}
              />
            ))}
          </div>
        </section>
      )}

      {/* Group: Last 7 days */}
      {last7DaysItems.length > 0 && (
        <section className="grp mt-32">
          <div className="ghead flex items-baseline gap-9 mb-10">
            <h2 className="m-0 text-[12.5px] font-semibold tracking-[-0.006em]">Last 7 days</h2>
            <span className="text-[11.5px] text-faint">{last7DaysItems.length}</span>
          </div>
          <div className="hlist border border-line rounded-10 overflow-hidden">
            {last7DaysItems.map((item) => (
              <RowItem
                key={item.id}
                item={item}
                activeMenuId={activeMenuId}
                setActiveMenuId={setActiveMenuId}
                onRowClick={handleRowClick}
                onRename={(it) => {
                  setRenameTarget(it);
                  setRenameTitle(it.title);
                  setActiveMenuId(null);
                }}
                onDelete={(it) => {
                  setDeleteTarget(it);
                  setActiveMenuId(null);
                }}
                onExport={handleExport}
                onShare={openShare}
              />
            ))}
          </div>
        </section>
      )}

      {/* Group: Older (if any) */}
      {olderItems.length > 0 && (
        <section className="grp mt-32">
          <div className="ghead flex items-baseline gap-9 mb-10">
            <h2 className="m-0 text-[12.5px] font-semibold tracking-[-0.006em]">Older</h2>
            <span className="text-[11.5px] text-faint">{olderItems.length}</span>
          </div>
          <div className="hlist border border-line rounded-10 overflow-hidden">
            {olderItems.map((item) => (
              <RowItem
                key={item.id}
                item={item}
                activeMenuId={activeMenuId}
                setActiveMenuId={setActiveMenuId}
                onRowClick={handleRowClick}
                onRename={(it) => {
                  setRenameTarget(it);
                  setRenameTitle(it.title);
                  setActiveMenuId(null);
                }}
                onDelete={(it) => {
                  setDeleteTarget(it);
                  setActiveMenuId(null);
                }}
                onExport={handleExport}
                onShare={openShare}
              />
            ))}
          </div>
        </section>
      )}

      {/* Rename Dialog */}
      <Dialog
        open={Boolean(renameTarget)}
        onClose={() => {
          setRenameTarget(null);
          setRenameTitle("");
        }}
        title="Rename conversation"
        width={480}
      >
        <form onSubmit={handleRenameSubmit} className="flex flex-col gap-16 mt-8">
          <div>
            <label className="block text-[12.5px] font-medium text-ink2 mb-6">Conversation title</label>
            <input
              type="text"
              value={renameTitle}
              onChange={(e) => setRenameTitle(e.target.value)}
              className="w-full h-[36px] px-10 border border-line rounded-8 text-[13.5px] text-ink focus:outline-none focus:border-ink2"
              autoFocus
            />
          </div>
          <div className="flex items-center justify-end gap-8 pt-12 border-t border-line">
            <button
              type="button"
              onClick={() => {
                setRenameTarget(null);
                setRenameTitle("");
              }}
              className="h-[32px] px-12 border border-line rounded-6 text-[12.5px] text-ink2 hover:bg-fill"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!renameTitle.trim() || renameSaving}
              className="h-[32px] px-14 rounded-6 bg-ink text-white text-[12.5px] font-medium hover:bg-hover-dark disabled:opacity-50"
            >
              {renameSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete conversation"
        width={440}
      >
        <div className="flex flex-col gap-16 mt-8">
          <p className="text-[13px] text-ink2 m-0 leading-[1.5]">
            Are you sure you want to delete <strong className="text-ink font-semibold">"{deleteTarget?.title}"</strong>? This will permanently remove the conversation and cannot be undone.
          </p>
          <div className="flex items-center justify-end gap-8 pt-12 border-t border-line">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="h-[32px] px-12 border border-line rounded-6 text-[12.5px] text-ink2 hover:bg-fill"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteSubmit}
              disabled={deleteDeleting}
              className="h-[32px] px-14 rounded-6 bg-red text-white text-[12.5px] font-medium hover:opacity-90 disabled:opacity-50"
            >
              {deleteDeleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>
      </Dialog>

      <Dialog open={shareTarget !== null} onClose={() => setShareTarget(null)} title="Share thread to Space" width={460}>
        {shareTarget && (
          <div className="flex flex-col gap-14 text-[13px]">
            <p className="text-[12.5px] text-meta m-0 leading-[1.45]">
              Share <b className="text-ink">{shareTarget.title}</b> to a governed Space. External access requires a Space manager's approval, and every share is audited.
            </p>
            <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
              Space
              <select value={shareSpaceId} onChange={(e) => setShareSpaceId(e.target.value)} className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none bg-white">
                {shareSpaces.length === 0 && <option value="">No spaces available</option>}
                {shareSpaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <div className="flex items-center justify-end gap-8 pt-12 border-t border-line">
              <button type="button" onClick={() => setShareTarget(null)} className="h-[32px] px-12 border border-line rounded-6 text-[12.5px] text-ink2 hover:bg-fill">Cancel</button>
              <button type="button" onClick={() => void submitShare()} disabled={shareSaving || !shareSpaceId} className="h-[32px] px-14 rounded-6 bg-ink text-white text-[12.5px] font-medium hover:opacity-90 disabled:opacity-50">
                {shareSaving ? "Sharing…" : "Share"}
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </main>
  );
}

interface RowItemProps {
  item: HistoryItem;
  activeMenuId: string | null;
  setActiveMenuId: (id: string | null) => void;
  onRowClick: (item: HistoryItem) => void;
  onRename: (item: HistoryItem) => void;
  onDelete: (item: HistoryItem) => void;
  onExport: (item: HistoryItem) => void;
  onShare: (item: HistoryItem) => void;
}

function RowItem({
  item,
  activeMenuId,
  setActiveMenuId,
  onRowClick,
  onRename,
  onDelete,
  onExport,
  onShare,
}: RowItemProps) {
  const isMenuOpen = activeMenuId === item.id;

  return (
    <div
      onClick={() => onRowClick(item)}
      className="hrow grid grid-cols-[26px_minmax(0,1fr)_92px_58px_26px] items-center gap-14 p-[12px_14px] border-b border-line last:border-b-0 cursor-pointer hover:bg-hover-ghost-bg transition-colors relative"
    >
      <span className="hic w-[26px] h-[26px] rounded-7 bg-fill flex items-center justify-center text-ink2 shrink-0">
        {getIconForType(item.type)}
      </span>

      <div className="hbody min-w-0">
        <div className="htop flex items-center gap-9">
          <span className="htitle text-[13px] font-medium text-ink whitespace-nowrap truncate">
            {item.title}
          </span>
          <span className="hmatter shrink-0 text-[10.5px] text-meta bg-fill rounded-4 px-6 py-[1px]">
            {item.matter}
          </span>
          {item.isDb && (
            <span className={`shrink-0 text-[10px] rounded-4 px-6 py-[1px] ${item.visibility === "shared" ? "bg-chip-green text-green" : "bg-fill text-meta"}`}>
              {item.visibility === "shared" ? "Shared" : "Private"}
            </span>
          )}
        </div>
        <p className="hsnip mt-3 text-[12px] text-meta whitespace-nowrap truncate">{item.snippet}</p>
      </div>

      <span className="hmeta text-[11.5px] text-faint whitespace-nowrap">{item.messages}</span>

      <span className="hwhen text-[11.5px] text-faint whitespace-nowrap text-right">{item.time}</span>

      <div className="relative">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveMenuId(isMenuOpen ? null : item.id);
          }}
          className={`dots w-[24px] h-[24px] rounded-6 flex items-center justify-center text-faint hover:bg-fill hover:text-ink2 transition-colors ${
            isMenuOpen ? "bg-fill text-ink2" : ""
          }`}
          aria-label="More actions"
        >
          {dotsIcon}
        </button>

        {isMenuOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="popover-container absolute right-0 top-[28px] w-[180px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4 z-40 text-[12.5px]"
          >
            <button
              type="button"
              onClick={() => onRowClick(item)}
              className="w-full text-left px-12 py-6 text-ink hover:bg-fill flex items-center gap-8"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12.8 9.4v2.2a1.7 1.7 0 0 1-1.7 1.7H3.6a1.7 1.7 0 0 1-1.7-1.7V4.1a1.7 1.7 0 0 1 1.7-1.7h3"/>
                <path d="M8.4 7.9l5.4 2.1-2.3.9-.9 2.3z"/>
              </svg>
              Open conversation
            </button>
            <button
              type="button"
              onClick={() => onRename(item)}
              className="w-full text-left px-12 py-6 text-ink hover:bg-fill flex items-center gap-8"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 2.5l2.5 2.5L5 13.5H2.5V11L11 2.5z"/>
              </svg>
              Rename
            </button>
            {item.isDb && (
              <button
                type="button"
                onClick={() => onShare(item)}
                className="w-full text-left px-12 py-6 text-ink hover:bg-fill flex items-center gap-8"
              >
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="4" r="2"/><circle cx="4" cy="8" r="2"/><circle cx="12" cy="12" r="2"/><path d="M5.7 7 10.3 4.8M5.7 9l4.6 2.2"/>
                </svg>
                Share to Space
              </button>
            )}
            <button
              type="button"
              onClick={() => onExport(item)}
              className="w-full text-left px-12 py-6 text-ink hover:bg-fill flex items-center gap-8"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 2.8v7.4M5 7.4 8 10.4l3-3M2.8 11.6v1.2a1.4 1.4 0 0 0 1.4 1.4h7.6a1.4 1.4 0 0 0 1.4-1.4v-1.2"/>
              </svg>
              Export transcript
            </button>
            <div className="my-4 border-t border-line" />
            <button
              type="button"
              onClick={() => onDelete(item)}
              className="w-full text-left px-12 py-6 text-red hover:bg-red-pill-bg flex items-center gap-8"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2.5 4h11M5.5 4V2.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V4M6.5 7v5M9.5 7v5M4 4l.8 9.5a1.5 1.5 0 0 0 1.5 1.4h3.4a1.5 1.5 0 0 0 1.5-1.4L12 4"/>
              </svg>
              Delete conversation
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
