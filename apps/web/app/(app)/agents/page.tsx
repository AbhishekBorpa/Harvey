"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const createIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
    <path d="M8 3.4v9.2M3.4 8h9.2" />
  </svg>
);

const filterIcon = (
  <svg className="text-meta" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 6.4 8 3.4l3 3M11 9.6 8 12.6l-3-3" />
  </svg>
);

const searchIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="7.1" cy="7.1" r="4.4" />
    <path d="M10.4 10.4 13.2 13.2" />
  </svg>
);

const manageIcon = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 8h7M8.2 4.5 11.7 8l-3.5 3.5" />
  </svg>
);

const pdfIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
    <path d="M9.2 2.4v3.6h3.6" />
  </svg>
);

const tableIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2.6" width="12" height="10.8" rx="1.6" />
    <path d="M2 6.4h12M6.4 6.4v7" />
  </svg>
);

const chatIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 3.4C6.9 2.4 5.4 2 3.8 2H2.6v9.6h1.6c1.4 0 2.8.4 3.8 1.4 1-1 2.4-1.4 3.8-1.4h1.6V2h-1.2c-1.6 0-3.1.4-4.2 1.4z" />
    <path d="M8 3.4v9.6" />
  </svg>
);

const alertIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.9 2.7 13.3 6.1 6.2 13.2l-3.5.7.7-3.5z" />
  </svg>
);

const contractIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 2.2 3.2 4v3.9c0 3 2 5.4 4.8 6.1 2.8-.7 4.8-3.1 4.8-6.1V4z" />
    <path d="M6 8l1.5 1.5L10.2 6.8" />
  </svg>
);

const clockIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="8" r="5.6" />
    <path d="M8 4.8V8l2.2 1.5" />
  </svg>
);

function getAgentIcon(iconType?: string) {
  switch (iconType) {
    case "table":
      return tableIcon;
    case "chat":
      return chatIcon;
    case "alert":
      return alertIcon;
    case "contract":
      return contractIcon;
    case "clock":
      return clockIcon;
    case "pdf":
    default:
      return pdfIcon;
  }
}

type AgentItem = {
  id: string;
  title: string;
  desc: string;
  iconType: string;
  pill: "pub" | "draft" | "pause";
  pillLabel: string;
  meta: string;
  owner: string;
  shared: boolean;
  practiceArea: string;
};

const DEFAULT_AGENTS: AgentItem[] = [
  {
    id: "diligence-summariser",
    title: "Diligence summariser",
    desc: "Reads every document in a data room and drafts a diligence summary organised by workstream.",
    iconType: "pdf",
    pill: "pub",
    pillLabel: "Published",
    meta: "128 runs · 2h ago",
    owner: "MT",
    shared: false,
    practiceArea: "Corporate",
  },
  {
    id: "clause-extractor",
    title: "Clause extractor",
    desc: "Pulls termination, liability and governing-law clauses out of a document set into a review table.",
    iconType: "table",
    pill: "pub",
    pillLabel: "Published",
    meta: "342 runs · 40m ago",
    owner: "MT",
    shared: false,
    practiceArea: "Commercial",
  },
  {
    id: "deposition-prep",
    title: "Deposition prep",
    desc: "Builds a witness prep pack from deposition transcripts, pleadings and prior testimony.",
    iconType: "chat",
    pill: "pub",
    pillLabel: "Published",
    meta: "57 runs · Yesterday",
    owner: "AK",
    shared: false,
    practiceArea: "Litigation",
  },
  {
    id: "client-alert-drafter",
    title: "Client alert drafter",
    desc: "Turns a new judgment or filing into a client alert in the firm's house style.",
    iconType: "alert",
    pill: "draft",
    pillLabel: "Draft",
    meta: "Not run yet",
    owner: "AK",
    shared: true,
    practiceArea: "Regulatory",
  },
  {
    id: "contract-deviation-check",
    title: "Contract deviation check",
    desc: "Compares incoming agreements against the firm playbook and flags departures clause by clause.",
    iconType: "contract",
    pill: "pub",
    pillLabel: "Published",
    meta: "96 runs · 3d ago",
    owner: "RS",
    shared: true,
    practiceArea: "Commercial",
  },
  {
    id: "filing-tracker",
    title: "Filing tracker",
    desc: "Watches court dockets for new filings in open matters and posts a daily digest.",
    iconType: "clock",
    pill: "pause",
    pillLabel: "Paused",
    meta: "1,204 runs · 5d ago",
    owner: "RS",
    shared: true,
    practiceArea: "Litigation",
  },
];

function pillVariant(pill: AgentItem["pill"]) {
  if (pill === "pub") return "bg-green-pill-bg border-green-pill-border text-green";
  if (pill === "draft") return "bg-white border-border-muted text-avatar-text";
  return "bg-[var(--amber)]/10 border-[var(--amber)]/30 text-amber";
}

function pillDot(pill: AgentItem["pill"]) {
  if (pill === "pub") return "bg-green";
  if (pill === "draft") return "bg-faint";
  return "bg-amber";
}

export default function AgentsPage() {
  const router = useRouter();
  const [agents, setAgents] = React.useState<AgentItem[]>(DEFAULT_AGENTS);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [practiceFilter, setPracticeFilter] = React.useState<string>("all");
  const [ownerFilter, setOwnerFilter] = React.useState<string>("all");

  const [statusMenuOpen, setStatusMenuOpen] = React.useState(false);
  const [practiceMenuOpen, setPracticeMenuOpen] = React.useState(false);
  const [ownerMenuOpen, setOwnerMenuOpen] = React.useState(false);

  // Load real agents from DB through API
  React.useEffect(() => {
    fetch("/api/agents", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.agents && data.agents.length > 0) {
          const mapped: AgentItem[] = data.agents.map((a: any) => {
            const cfg = a.config ?? {};
            const isPaused = cfg.paused === true || a.status === "archived";
            const pill: AgentItem["pill"] = isPaused ? "pause" : a.status === "published" ? "pub" : "draft";
            const pillLabel = isPaused ? "Paused" : a.status === "published" ? "Published" : "Draft";

            return {
              id: a.id,
              title: a.name,
              desc: cfg.description || a.instructions?.slice(0, 100) || "",
              iconType: cfg.icon || "pdf",
              pill,
              pillLabel,
              meta: cfg.runsCount !== undefined ? `${cfg.runsCount} runs · ${cfg.lastRun ?? "Recently"}` : "0 runs · New",
              owner: cfg.initials || "You",
              shared: cfg.shared === true,
              practiceArea: cfg.practiceArea || "General",
            };
          });

          // Combine with any default templates if fewer than 6
          const combined = [...mapped];
          for (const def of DEFAULT_AGENTS) {
            if (!combined.some((item) => item.title.toLowerCase() === def.title.toLowerCase())) {
              combined.push(def);
            }
          }
          setAgents(combined);
        }
      })
      .catch(() => {});
  }, []);

  // Filter items
  const filteredAgents = agents.filter((a) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = a.title.toLowerCase().includes(q);
      const matchDesc = a.desc.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc) return false;
    }
    if (statusFilter !== "all") {
      if (statusFilter === "published" && a.pill !== "pub") return false;
      if (statusFilter === "draft" && a.pill !== "draft") return false;
      if (statusFilter === "paused" && a.pill !== "pause") return false;
    }
    if (practiceFilter !== "all" && a.practiceArea.toLowerCase() !== practiceFilter.toLowerCase()) {
      return false;
    }
    if (ownerFilter !== "all" && a.owner.toLowerCase() !== ownerFilter.toLowerCase()) {
      return false;
    }
    return true;
  });

  const yourAgents = filteredAgents.filter((a) => !a.shared);
  const sharedAgents = filteredAgents.filter((a) => a.shared);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[30px_20px_32px] min-[901px]:p-[48px_47px_40px_32px]">
      <div className="head flex items-start flex-wrap max-[900px]:gap-14 min-[901px]:gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Agents
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Delegate recurring work to agents that run on your matters
          </p>
        </div>
        <Link
          href="/agents/new"
          className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark max-[900px]:ml-0 min-[901px]:ml-auto"
        >
          {createIcon}
          Create agent
        </Link>
      </div>

      <div className="filters relative flex items-center flex-wrap min-[901px]:flex-nowrap gap-8 mt-11">
        {/* Status Filter */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setStatusMenuOpen(!statusMenuOpen);
              setPracticeMenuOpen(false);
              setOwnerMenuOpen(false);
            }}
            className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 bg-white text-[12.5px] tracking-[-0.005em] text-ink hover:bg-hover-ghost-bg hover:border-hover-ghost-border"
          >
            {statusFilter === "all" ? "Status" : `Status: ${statusFilter}`}
            {filterIcon}
          </button>
          {statusMenuOpen && (
            <div className="absolute left-0 top-[34px] z-30 w-[140px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4">
              {["all", "published", "draft", "paused"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setStatusMenuOpen(false);
                  }}
                  className={`w-full text-left px-10 py-6 text-[12.5px] capitalize hover:bg-fill ${
                    statusFilter === st ? "font-semibold text-ink" : "text-ink2"
                  }`}
                >
                  {st === "all" ? "All statuses" : st}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Practice Area Filter */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setPracticeMenuOpen(!practiceMenuOpen);
              setStatusMenuOpen(false);
              setOwnerMenuOpen(false);
            }}
            className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 bg-white text-[12.5px] tracking-[-0.005em] text-ink hover:bg-hover-ghost-bg hover:border-hover-ghost-border"
          >
            {practiceFilter === "all" ? "Practice area" : `Area: ${practiceFilter}`}
            {filterIcon}
          </button>
          {practiceMenuOpen && (
            <div className="absolute left-0 top-[34px] z-30 w-[160px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4">
              {["all", "Corporate", "Commercial", "Litigation", "Regulatory"].map((pa) => (
                <button
                  key={pa}
                  type="button"
                  onClick={() => {
                    setPracticeFilter(pa);
                    setPracticeMenuOpen(false);
                  }}
                  className={`w-full text-left px-10 py-6 text-[12.5px] hover:bg-fill ${
                    practiceFilter === pa ? "font-semibold text-ink" : "text-ink2"
                  }`}
                >
                  {pa === "all" ? "All areas" : pa}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Owner Filter */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOwnerMenuOpen(!ownerMenuOpen);
              setStatusMenuOpen(false);
              setPracticeMenuOpen(false);
            }}
            className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 bg-white text-[12.5px] tracking-[-0.005em] text-ink hover:bg-hover-ghost-bg hover:border-hover-ghost-border"
          >
            {ownerFilter === "all" ? "Owner" : `Owner: ${ownerFilter}`}
            {filterIcon}
          </button>
          {ownerMenuOpen && (
            <div className="absolute left-0 top-[34px] z-30 w-[130px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4">
              {["all", "MT", "AK", "RS"].map((ow) => (
                <button
                  key={ow}
                  type="button"
                  onClick={() => {
                    setOwnerFilter(ow);
                    setOwnerMenuOpen(false);
                  }}
                  className={`w-full text-left px-10 py-6 text-[12.5px] hover:bg-fill ${
                    ownerFilter === ow ? "font-semibold text-ink" : "text-ink2"
                  }`}
                >
                  {ow === "all" ? "All owners" : ow}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Reset filters if any active */}
        {(statusFilter !== "all" || practiceFilter !== "all" || ownerFilter !== "all" || searchQuery) && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter("all");
              setPracticeFilter("all");
              setOwnerFilter("all");
              setSearchQuery("");
            }}
            className="text-[12px] text-meta hover:text-ink underline ml-4"
          >
            Reset
          </button>
        )}

        {/* Search */}
        <label className="search flex items-center gap-8 h-[30px] px-10 bg-fill rounded-8 text-meta max-[900px]:w-full max-[900px]:ml-0 min-[901px]:w-[337px] min-[901px]:max-w-full min-[901px]:ml-auto">
          {searchIcon}
          <input
            type="text"
            placeholder="Search agents"
            aria-label="Search agents"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink placeholder-input-placeholder"
          />
        </label>
      </div>

      {/* Your Agents */}
      <section className="sec mt-34">
        <div className="sechead flex items-baseline gap-10 mb-14">
          <h2 className="m-0 text-[13px] font-semibold tracking-[-0.006em]">Your agents</h2>
          <span className="count text-[12px] text-faint">{yourAgents.length}</span>
          <button
            type="button"
            onClick={() => setOwnerFilter("MT")}
            className="link ml-auto text-[12.5px] text-meta flex items-center gap-5 hover:text-ink"
          >
            Manage
            {manageIcon}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 min-[1251px]:grid-cols-3 gap-16">
          {yourAgents.map((a) => (
            <article
              key={a.id}
              onClick={() => router.push(`/agents/${a.id}`)}
              className="card group relative bg-card rounded-10 p-[17px_17px_14px] min-h-[150px] flex flex-col cursor-pointer hover:bg-hover-card transition-colors duration-[120ms]"
            >
              <div className="absolute top-[12px] right-[12px] opacity-0 group-hover:opacity-100 transition-opacity z-10">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/agents/${a.id}/edit`);
                  }}
                  className="h-[24px] px-8 rounded-5 bg-white border border-line text-[11px] font-medium text-ink hover:bg-fill shadow-sm flex items-center gap-4"
                >
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11.6 2.6 13.4 4.4 6.6 11.2l-2.4.6.6-2.4z" />
                  </svg>
                  Edit
                </button>
              </div>
              <div className="top flex gap-11">
                <span className="tile w-[30px] h-[30px] shrink-0 rounded-8 bg-white border border-line flex items-center justify-center text-ink">
                  {getAgentIcon(a.iconType)}
                </span>
                <div className="ttl min-w-0">
                  <h3 className="m-0 text-[13px] font-semibold tracking-[-0.012em] leading-[1.3] text-ink">{a.title}</h3>
                  <p className="mt-4 text-[12px] leading-[1.45] tracking-[-0.004em] text-meta line-clamp-2">{a.desc}</p>
                </div>
              </div>
              <div className="foot mt-auto pt-12 flex items-center gap-10">
                <span className={`pill inline-flex items-center gap-5 h-[20px] px-[7px] rounded-5 text-[11px] font-medium border border-[1px] whitespace-nowrap ${pillVariant(a.pill)}`}>
                  <span className={`i w-[5px] h-[5px] rounded-full shrink-0 ${pillDot(a.pill)}`} />
                  {a.pillLabel}
                </span>
                <span className="meta text-[11.5px] text-faint">{a.meta}</span>
                <span className="owner ml-auto w-[20px] h-[20px] rounded-[50%] bg-avatar-bg text-avatar-text text-[9px] font-semibold flex items-center justify-center">
                  {a.owner}
                </span>
              </div>
            </article>
          ))}
          {yourAgents.length === 0 && (
            <div className="col-span-3 py-24 text-center text-meta text-[13px]">
              No agents matching your filter criteria.
            </div>
          )}
        </div>
      </section>

      {/* Shared with your group */}
      <section className="sec mt-34">
        <div className="sechead flex items-baseline gap-10 mb-14">
          <h2 className="m-0 text-[13px] font-semibold tracking-[-0.006em]">Shared with your group</h2>
          <span className="count text-[12px] text-faint">{sharedAgents.length}</span>
          <button
            type="button"
            onClick={() => {
              setStatusFilter("all");
              setPracticeFilter("all");
              setOwnerFilter("all");
              setSearchQuery("");
            }}
            className="link ml-auto text-[12.5px] text-meta flex items-center gap-5 hover:text-ink"
          >
            See all
            {manageIcon}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 min-[1251px]:grid-cols-3 gap-16">
          {sharedAgents.map((a) => (
            <article
              key={a.id}
              onClick={() => router.push(`/agents/${a.id}`)}
              className="card group relative bg-card rounded-10 p-[17px_17px_14px] min-h-[150px] flex flex-col cursor-pointer hover:bg-hover-card transition-colors duration-[120ms]"
            >
              <div className="absolute top-[12px] right-[12px] opacity-0 group-hover:opacity-100 transition-opacity z-10">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/agents/${a.id}/edit`);
                  }}
                  className="h-[24px] px-8 rounded-5 bg-white border border-line text-[11px] font-medium text-ink hover:bg-fill shadow-sm flex items-center gap-4"
                >
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11.6 2.6 13.4 4.4 6.6 11.2l-2.4.6.6-2.4z" />
                  </svg>
                  Edit
                </button>
              </div>
              <div className="top flex gap-11">
                <span className="tile w-[30px] h-[30px] shrink-0 rounded-8 bg-white border border-line flex items-center justify-center text-ink">
                  {getAgentIcon(a.iconType)}
                </span>
                <div className="ttl min-w-0">
                  <h3 className="m-0 text-[13px] font-semibold tracking-[-0.012em] leading-[1.3] text-ink">{a.title}</h3>
                  <p className="mt-4 text-[12px] leading-[1.45] tracking-[-0.004em] text-meta line-clamp-2">{a.desc}</p>
                </div>
              </div>
              <div className="foot mt-auto pt-12 flex items-center gap-10">
                <span className={`pill inline-flex items-center gap-5 h-[20px] px-[7px] rounded-5 text-[11px] font-medium border border-[1px] whitespace-nowrap ${pillVariant(a.pill)}`}>
                  <span className={`i w-[5px] h-[5px] rounded-full shrink-0 ${pillDot(a.pill)}`} />
                  {a.pillLabel}
                </span>
                <span className="meta text-[11.5px] text-faint">{a.meta}</span>
                <span className="owner ml-auto w-[20px] h-[20px] rounded-[50%] bg-avatar-bg text-avatar-text text-[9px] font-semibold flex items-center justify-center">
                  {a.owner}
                </span>
              </div>
            </article>
          ))}
          {sharedAgents.length === 0 && (
            <div className="col-span-3 py-24 text-center text-meta text-[13px]">
              No shared agents matching your filter criteria.
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
