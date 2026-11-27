"use client";

import * as React from "react";
import { Dialog, Button } from "@harvey/ui";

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

const filterChevronIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 6.4 8 3.4l3 3M11 9.6 8 12.6l-3-3" />
  </svg>
);

const funnelFilterIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.6 4h10.8l-4.2 4.8v3.4l-2.4 1.2V8.8z" />
  </svg>
);

export type GuideRule = {
  id: string;
  category: string;
  title: string;
  scope: string;
  desc: string;
  owner: string;
  updated: string;
  enabled: boolean;
};

const INITIAL_RULES: GuideRule[] = [
  {
    id: "g-1",
    category: "Drafting style",
    title: "Use the firm's defined terms",
    scope: "Everyone",
    desc: "Repeat the defined term exactly as it appears in the agreement, including capitalisation. Never invent a shorthand.",
    owner: "MT",
    updated: "2 days ago",
    enabled: true,
  },
  {
    id: "g-2",
    category: "Drafting style",
    title: "No headings in client emails",
    scope: "Everyone",
    desc: "Write client updates as continuous prose with a short subject line. Avoid bullet lists unless the client asks for them.",
    owner: "AK",
    updated: "5 days ago",
    enabled: true,
  },
  {
    id: "g-3",
    category: "Drafting style",
    title: "Keep paragraphs under 120 words",
    scope: "M&A group",
    desc: "Long paragraphs get skipped. Split at the point where the reader needs a breath.",
    owner: "RS",
    updated: "2 weeks ago",
    enabled: false,
  },
  {
    id: "g-4",
    category: "Citation and research",
    title: "Cite the page for every factual statement",
    scope: "Everyone",
    desc: "Every assertion about a document must carry a citation to the page it came from. Do not cite a whole document.",
    owner: "MT",
    updated: "1 day ago",
    enabled: true,
  },
  {
    id: "g-5",
    category: "Citation and research",
    title: "Prefer primary sources",
    scope: "Everyone",
    desc: "Cite the statute, rule or judgment rather than a secondary summary. If only a summary is available, say so.",
    owner: "MT",
    updated: "3 weeks ago",
    enabled: true,
  },
  {
    id: "g-6",
    category: "Client communications",
    title: "Flag anything sent outside the firm",
    scope: "Everyone",
    desc: "Drafts that leave the firm must be marked DRAFT — NOT FOR CIRCULATION until a partner approves.",
    owner: "AK",
    updated: "1 week ago",
    enabled: true,
  },
];

const CATEGORIES = [
  "Drafting style",
  "Citation and research",
  "Client communications",
];

const SCOPES = [
  "Everyone",
  "M&A group",
  "Litigation",
  "Corporate",
  "Tax",
];

export default function GuidancePage() {
  const [rules, setRules] = React.useState<GuideRule[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("harvey_guidance_rules");
        if (saved) return JSON.parse(saved);
      } catch {
        // use default
      }
    }
    return INITIAL_RULES;
  });

  const [search, setSearch] = React.useState("");
  const [selectedScope, setSelectedScope] = React.useState<string>("Everyone");
  const [selectedCategory, setSelectedCategory] = React.useState<string>("All categories");
  const [enabledOnly, setEnabledOnly] = React.useState<boolean>(false);

  // Dropdown states
  const [scopeDropdownOpen, setScopeDropdownOpen] = React.useState(false);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = React.useState(false);
  const scopeDropdownRef = React.useRef<HTMLDivElement>(null);
  const categoryDropdownRef = React.useRef<HTMLDivElement>(null);

  // Modal states
  const [createModalOpen, setCreateModalOpen] = React.useState(false);
  const [editRule, setEditRule] = React.useState<GuideRule | null>(null);

  // Form states for new rule
  const [newTitle, setNewTitle] = React.useState("");
  const [newCategory, setNewCategory] = React.useState("Drafting style");
  const [newScope, setNewScope] = React.useState("Everyone");
  const [newDesc, setNewDesc] = React.useState("");
  const [newEnabled, setNewEnabled] = React.useState(true);

  // Form states for editing rule
  const [editTitle, setEditTitle] = React.useState("");
  const [editCategory, setEditCategory] = React.useState("Drafting style");
  const [editScope, setEditScope] = React.useState("Everyone");
  const [editDesc, setEditDesc] = React.useState("");
  const [editEnabled, setEditEnabled] = React.useState(true);

  // Close dropdowns on outside click
  React.useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (scopeDropdownRef.current && !scopeDropdownRef.current.contains(e.target as Node)) {
        setScopeDropdownOpen(false);
      }
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(e.target as Node)) {
        setCategoryDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load rules from API on mount
  React.useEffect(() => {
    fetch("/api/guidance", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const apiRules = data?.rules ?? data?.guidance;
        if (Array.isArray(apiRules) && apiRules.length > 0) {
          setRules(
            apiRules.map((r: any) => ({
              id: r.id,
              category: r.category ?? "General",
              title: r.title,
              scope: r.scope ?? "Everyone",
              desc: r.body ?? r.desc ?? "",
              owner: "WS",
              updated: r.updatedAt ? new Date(r.updatedAt).toLocaleDateString() : "Active",
              enabled: Boolean(r.enabled ?? true),
            })),
          );
        }
      })
      .catch(() => {});
  }, []);

  // Save rules to localStorage
  const updateRules = React.useCallback((next: GuideRule[] | ((prev: GuideRule[]) => GuideRule[])) => {
    setRules((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("harvey_guidance_rules", JSON.stringify(resolved));
        } catch {
          // ignore
        }
      }
      return resolved;
    });
  }, []);

  // Toggle single rule switch
  const handleToggle = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const current = rules.find((r) => r.id === id);
    const nextEnabled = current ? !current.enabled : true;
    updateRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: nextEnabled, updated: "Just now" } : r))
    );
    void fetch(`/api/guidance/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: nextEnabled }),
    }).catch(() => {});
  };

  // Open edit modal
  const handleOpenEdit = (rule: GuideRule) => {
    setEditRule(rule);
    setEditTitle(rule.title);
    setEditCategory(rule.category);
    setEditScope(rule.scope);
    setEditDesc(rule.desc);
    setEditEnabled(rule.enabled);
  };

  // Save edited rule
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRule || !editTitle.trim() || !editDesc.trim()) return;

    const targetId = editRule.id;
    updateRules((prev) =>
      prev.map((r) =>
        r.id === targetId
          ? {
              ...r,
              title: editTitle.trim(),
              category: editCategory,
              scope: editScope,
              desc: editDesc.trim(),
              enabled: editEnabled,
              updated: "Just now",
            }
          : r
      )
    );
    void fetch(`/api/guidance/${targetId}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle.trim(),
        body: editDesc.trim(),
        enabled: editEnabled,
      }),
    }).catch(() => {});
    setEditRule(null);
  };

  // Delete rule
  const handleDeleteRule = (id: string) => {
    updateRules((prev) => prev.filter((r) => r.id !== id));
    void fetch(`/api/guidance/${id}`, {
      method: "DELETE",
      credentials: "include",
    }).catch(() => {});
    setEditRule(null);
  };

  // Create new rule
  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDesc.trim()) return;

    let createdId = `g-${Date.now()}`;
    try {
      const res = await fetch("/api/guidance", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          body: newDesc.trim(),
          enabled: newEnabled,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        createdId = data.rule?.id ?? data.guidance?.id ?? createdId;
      }
    } catch {}

    const rule: GuideRule = {
      id: createdId,
      title: newTitle.trim(),
      category: newCategory,
      scope: newScope,
      desc: newDesc.trim(),
      owner: "ME",
      updated: "Just now",
      enabled: newEnabled,
    };

    updateRules((prev) => [rule, ...prev]);
    setNewTitle("");
    setNewDesc("");
    setNewEnabled(true);
    setCreateModalOpen(false);
  };

  // Filtered rules
  const filteredRules = React.useMemo(() => {
    return rules.filter((r) => {
      // Search
      if (search.trim()) {
        const q = search.toLowerCase();
        const matches =
          r.title.toLowerCase().includes(q) ||
          r.desc.toLowerCase().includes(q) ||
          r.scope.toLowerCase().includes(q);
        if (!matches) return false;
      }
      // Scope filter: if "Everyone" or "All scopes", show all unless a specific non-Everyone scope is chosen
      if (selectedScope !== "All scopes" && selectedScope !== "Everyone") {
        if (r.scope !== selectedScope) return false;
      }
      // Category filter
      if (selectedCategory !== "All categories") {
        if (r.category !== selectedCategory) return false;
      }
      // Enabled only filter
      if (enabledOnly && !r.enabled) {
        return false;
      }
      return true;
    });
  }, [rules, search, selectedScope, selectedCategory, enabledOnly]);

  // Group by category
  const categoriesPresent = React.useMemo(() => {
    const set = new Set<string>();
    // preserve canonical order
    CATEGORIES.forEach((c) => set.add(c));
    rules.forEach((r) => set.add(r.category));
    return Array.from(set);
  }, [rules]);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_44px_32px]">
      {/* Header */}
      <div className="head flex items-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Guidance
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta max-w-[620px]">
            Firm guidance Harvey follows when it drafts, reviews and answers — house style, citation rules and client communication preferences.
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-fill rounded-8 text-meta w-[230px] max-w-full">
            {searchIcon}
            <input
              type="text"
              placeholder="Search guidance"
              aria-label="Search guidance"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink placeholder-input-placeholder"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="text-meta hover:text-ink text-[12px] p-0.5"
              >
                ✕
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark transition-colors"
          >
            {createIcon}
            Add guidance
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="filters flex items-center gap-8 mt-16 relative">
        {/* Scope Dropdown */}
        <div className="relative" ref={scopeDropdownRef}>
          <button
            type="button"
            onClick={() => {
              setScopeDropdownOpen(!scopeDropdownOpen);
              setCategoryDropdownOpen(false);
            }}
            className={`fbtn flex items-center gap-7 h-[30px] px-10 rounded-8 text-[12.5px] text-ink transition-colors ${
              selectedScope !== "All scopes"
                ? "bg-fill border border-border-muted"
                : "bg-white border border-line hover:bg-hover-ghost-bg hover:border-border-muted"
            }`}
          >
            {selectedScope}
            {filterChevronIcon}
          </button>
          {scopeDropdownOpen && (
            <div className="absolute left-0 top-[36px] w-[170px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4 z-30">
              <button
                type="button"
                onClick={() => {
                  setSelectedScope("All scopes");
                  setScopeDropdownOpen(false);
                }}
                className={`w-full text-left px-12 py-6 text-[12.5px] hover:bg-fill transition-colors ${
                  selectedScope === "All scopes" ? "font-medium text-ink bg-fill" : "text-ink2"
                }`}
              >
                All scopes
              </button>
              {SCOPES.map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => {
                    setSelectedScope(sc);
                    setScopeDropdownOpen(false);
                  }}
                  className={`w-full text-left px-12 py-6 text-[12.5px] hover:bg-fill transition-colors ${
                    selectedScope === sc ? "font-medium text-ink bg-fill" : "text-ink2"
                  }`}
                >
                  {sc}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category Dropdown */}
        <div className="relative" ref={categoryDropdownRef}>
          <button
            type="button"
            onClick={() => {
              setCategoryDropdownOpen(!categoryDropdownOpen);
              setScopeDropdownOpen(false);
            }}
            className={`fbtn flex items-center gap-7 h-[30px] px-10 rounded-8 text-[12.5px] text-ink transition-colors ${
              selectedCategory !== "All categories"
                ? "bg-fill border border-border-muted"
                : "bg-white border border-line hover:bg-hover-ghost-bg hover:border-border-muted"
            }`}
          >
            {selectedCategory}
            {filterChevronIcon}
          </button>
          {categoryDropdownOpen && (
            <div className="absolute left-0 top-[36px] w-[200px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4 z-30">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("All categories");
                  setCategoryDropdownOpen(false);
                }}
                className={`w-full text-left px-12 py-6 text-[12.5px] hover:bg-fill transition-colors ${
                  selectedCategory === "All categories" ? "font-medium text-ink bg-fill" : "text-ink2"
                }`}
              >
                All categories
              </button>
              {categoriesPresent.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setCategoryDropdownOpen(false);
                  }}
                  className={`w-full text-left px-12 py-6 text-[12.5px] hover:bg-fill transition-colors ${
                    selectedCategory === cat ? "font-medium text-ink bg-fill" : "text-ink2"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Enabled Only Filter Toggle */}
        <button
          type="button"
          onClick={() => setEnabledOnly(!enabledOnly)}
          className={`fbtn flex items-center gap-7 h-[30px] px-10 rounded-8 text-[12.5px] text-ink transition-colors ${
            enabledOnly
              ? "bg-fill border border-border-muted"
              : "bg-white border border-line hover:bg-hover-ghost-bg hover:border-border-muted"
          }`}
        >
          {funnelFilterIcon}
          Enabled only
        </button>
      </div>

      {/* Rules Grouped by Category */}
      {filteredRules.length === 0 ? (
        <div className="mt-40 border border-line rounded-10 p-40 text-center bg-card">
          <p className="text-[13.5px] font-medium text-ink">No guidance rules match your filters.</p>
          <p className="text-[12px] text-meta mt-4">
            Try adjusting your search query, scope, or category filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setSelectedScope("All scopes");
              setSelectedCategory("All categories");
              setEnabledOnly(false);
            }}
            className="mt-14 h-[30px] px-12 bg-white border border-line rounded-6 text-[12.5px] text-ink hover:bg-hover-ghost-bg"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        categoriesPresent.map((cat) => {
          const categoryRules = filteredRules.filter((r) => r.category === cat);
          if (categoryRules.length === 0) return null;

          return (
            <section key={cat} className="grp mt-28">
              <div className="ghead flex items-baseline gap-9 mb-10">
                <h2 className="m-0 text-[12.5px] font-semibold tracking-[-0.006em] text-ink">
                  {cat}
                </h2>
                <span className="text-[11.5px] text-faint">{categoryRules.length}</span>
                <span className="desc ml-auto text-[11.5px] text-faint">
                  Applies to everyone unless scoped
                </span>
              </div>
              <div className="list border border-line rounded-10 overflow-hidden bg-white">
                {categoryRules.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleOpenEdit(item)}
                    className="grow flex items-start gap-14 p-[14px_16px] border-b border-line last:border-b-0 cursor-pointer hover:bg-hover-ghost-bg transition-colors"
                  >
                    <div className="gbody flex-1 min-w-0">
                      <div className="gtitle flex items-center gap-9">
                        <h3 className="m-0 text-[13px] font-medium text-ink">{item.title}</h3>
                        <span className="scope text-[10.5px] text-meta bg-fill rounded-4 px-6 py-[1px]">
                          {item.scope}
                        </span>
                      </div>
                      <p className="mt-4 text-[12px] leading-[1.5] text-meta line-clamp-2">
                        {item.desc}
                      </p>
                      <div className="gmeta mt-7 flex items-center gap-8 text-[11px] text-faint">
                        <span className="av w-[18px] h-[18px] rounded-[50%] bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center">
                          {item.owner}
                        </span>
                        <span>Updated {item.updated}</span>
                      </div>
                    </div>
                    {/* Toggle Switch */}
                    <button
                      type="button"
                      onClick={(e) => handleToggle(e, item.id)}
                      className={`sw w-[34px] h-[20px] shrink-0 rounded-[20px] ${
                        item.enabled ? "bg-toggle-on" : "bg-toggle-off"
                      } relative mt-2 transition-colors duration-150 cursor-pointer`}
                      role="switch"
                      aria-checked={item.enabled}
                      aria-label={`Toggle ${item.title}`}
                    >
                      <span
                        className={`absolute left-[2px] top-[2px] w-[16px] h-[16px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.18)] transition-transform duration-150 ${
                          item.enabled ? "translate-x-[14px]" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          );
        })
      )}

      {/* Note Callout */}
      <div className="note mt-22 flex gap-10 border border-line rounded-10 p-[13px_15px] bg-card">
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          className="text-meta shrink-0 mt-1"
        >
          <circle cx="8" cy="8" r="5.8" />
          <path d="M8 7.4v3.2M8 5.2h.01" />
        </svg>
        <p className="m-0 text-[12px] leading-[1.55] text-meta">
          <b className="text-ink2 font-medium">Guidance is applied silently.</b> Harvey follows these instructions without mentioning them in answers. Changes take effect on the next conversation — nothing already drafted is rewritten.
        </p>
      </div>

      {/* Add Guidance Modal Dialog */}
      <Dialog
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Add guidance rule"
        width={560}
      >
        <form onSubmit={handleCreateRule} className="space-y-16">
          <p className="text-[12px] text-meta -mt-6 mb-16 leading-[1.5]">
            Configure firm rules and standards that Harvey adheres to silently during drafting, citations, and answers.
          </p>

          <div>
            <label className="block text-[12px] font-medium text-ink2 mb-6">
              Guidance title <span className="text-red">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Prefer primary sources over commentary"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full h-[34px] px-11 border border-line rounded-8 bg-white font-sans text-[13px] text-ink outline-none focus:border-ink2"
            />
          </div>

          <div className="grid grid-cols-2 gap-12">
            <div>
              <label className="block text-[12px] font-medium text-ink2 mb-6">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full h-[34px] px-10 border border-line rounded-8 bg-white font-sans text-[12.5px] text-ink outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ink2 mb-6">Applies to (Scope)</label>
              <select
                value={newScope}
                onChange={(e) => setNewScope(e.target.value)}
                className="w-full h-[34px] px-10 border border-line rounded-8 bg-white font-sans text-[12.5px] text-ink outline-none"
              >
                {SCOPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ink2 mb-6">
              Rule instructions <span className="text-red">*</span>
            </label>
            <textarea
              required
              rows={4}
              placeholder="Specify the exact instructions Harvey must follow when evaluating documents, citations, or drafting text..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full p-[10px_11px] border border-line rounded-8 bg-white font-sans text-[12.5px] text-ink outline-none focus:border-ink2 resize-none leading-[1.5]"
            />
          </div>

          <div className="flex items-center justify-between pt-8 border-t border-line">
            <label className="flex items-center gap-8 cursor-pointer select-none">
              <span
                onClick={() => setNewEnabled(!newEnabled)}
                className={`sw w-[34px] h-[20px] shrink-0 rounded-[20px] ${
                  newEnabled ? "bg-toggle-on" : "bg-toggle-off"
                } relative transition-colors duration-150 inline-block`}
              >
                <span
                  className={`absolute left-[2px] top-[2px] w-[16px] h-[16px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.18)] transition-transform duration-150 ${
                    newEnabled ? "translate-x-[14px]" : "translate-x-0"
                  }`}
                />
              </span>
              <span className="text-[12.5px] text-ink2">Active immediately</span>
            </label>

            <div className="flex items-center gap-8">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCreateModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="dark" size="sm" disabled={!newTitle.trim() || !newDesc.trim()}>
                Add rule
              </Button>
            </div>
          </div>
        </form>
      </Dialog>

      {/* Edit / Inspect Guidance Rule Dialog */}
      <Dialog
        open={Boolean(editRule)}
        onClose={() => setEditRule(null)}
        title="Guidance rule details"
        width={560}
      >
        {editRule && (
          <form onSubmit={handleSaveEdit} className="space-y-16">
            <div>
              <label className="block text-[12px] font-medium text-ink2 mb-6">Guidance title</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full h-[34px] px-11 border border-line rounded-8 bg-white font-sans text-[13px] text-ink outline-none focus:border-ink2"
              />
            </div>

            <div className="grid grid-cols-2 gap-12">
              <div>
                <label className="block text-[12px] font-medium text-ink2 mb-6">Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full h-[34px] px-10 border border-line rounded-8 bg-white font-sans text-[12.5px] text-ink outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-ink2 mb-6">Applies to (Scope)</label>
                <select
                  value={editScope}
                  onChange={(e) => setEditScope(e.target.value)}
                  className="w-full h-[34px] px-10 border border-line rounded-8 bg-white font-sans text-[12.5px] text-ink outline-none"
                >
                  {SCOPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-ink2 mb-6">Rule instructions</label>
              <textarea
                required
                rows={4}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full p-[10px_11px] border border-line rounded-8 bg-white font-sans text-[12.5px] text-ink outline-none focus:border-ink2 resize-none leading-[1.5]"
              />
            </div>

            <div className="flex items-center justify-between text-[11.5px] text-meta bg-card p-[10px_14px] rounded-8 border border-line">
              <div className="flex items-center gap-8">
                <span className="av w-[18px] h-[18px] rounded-[50%] bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center">
                  {editRule.owner}
                </span>
                <span>Last updated {editRule.updated}</span>
              </div>
              <label className="flex items-center gap-8 cursor-pointer select-none">
                <span
                  onClick={() => setEditEnabled(!editEnabled)}
                  className={`sw w-[34px] h-[20px] shrink-0 rounded-[20px] ${
                    editEnabled ? "bg-toggle-on" : "bg-toggle-off"
                  } relative transition-colors duration-150 inline-block`}
                >
                  <span
                    className={`absolute left-[2px] top-[2px] w-[16px] h-[16px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.18)] transition-transform duration-150 ${
                      editEnabled ? "translate-x-[14px]" : "translate-x-0"
                    }`}
                  />
                </span>
                <span className="text-[12px] text-ink font-medium">
                  {editEnabled ? "Rule enabled" : "Rule disabled"}
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-8 border-t border-line">
              <button
                type="button"
                onClick={() => handleDeleteRule(editRule.id)}
                className="h-[30px] px-12 rounded-6 border border-error-btn-border text-red bg-white hover:bg-error-btn-bg font-sans text-[12.5px] font-medium transition-colors"
              >
                Delete rule
              </button>

              <div className="flex items-center gap-8">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditRule(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="dark" size="sm">
                  Save changes
                </Button>
              </div>
            </div>
          </form>
        )}
      </Dialog>
    </main>
  );
}
