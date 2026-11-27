"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@harvey/ui";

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

const searchIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="7.1" cy="7.1" r="4.4" />
    <path d="M10.4 10.4 13.2 13.2" />
  </svg>
);

const reviewIcon = (
  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35">
    <rect x="2" y="2.6" width="12" height="10.8" rx="1.6" />
    <path d="M2 6.4h12M6.4 6.4v7" />
  </svg>
);

const outputIcon = (
  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
    <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
    <path d="M9.2 2.4v3.6h3.6" />
  </svg>
);

const draftIcon = (
  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
    <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
    <path d="M9.2 2.4v3.6h3.6" />
  </svg>
);

export type Workflow = {
  id: string;
  title: string;
  desc: string;
  kind: "Review" | "Draft" | "Output";
  steps: string;
  category: "Litigation" | "Transactional" | "Financial services";
};

const DEFAULT_WORKFLOWS: Workflow[] = [
  // Litigation
  {
    id: "summarize-discovery-responses",
    title: "Summarize discovery responses and objections",
    desc: "Upload discovery responses, and Harvey will generate a summary table.",
    kind: "Review",
    steps: "5 steps",
    category: "Litigation",
  },
  {
    id: "extract-metadata-contents-emails",
    title: "Extract metadata and contents of emails",
    desc: "Generate a table of key details, including date, sender, recipient, subject line, and chronology of…",
    kind: "Review",
    steps: "3 steps",
    category: "Litigation",
  },
  {
    id: "draft-memo-legal-research",
    title: "Draft memo from legal research",
    desc: "Provide a legal research question and upload any sources, and Harvey will draft a detailed memoranda…",
    kind: "Draft",
    steps: "2 steps",
    category: "Litigation",
  },
  {
    id: "draft-interim-memo-contextual-inquiry",
    title: "Draft an interim memo from contextual inquiry",
    desc: "Upload a contextual inquiry, and Harvey will draft a memo covering the agreement's interim oper…",
    kind: "Draft",
    steps: "2 steps",
    category: "Litigation",
  },
  {
    id: "analyze-court-transcript-key-topics",
    title: "Analyze a court transcript for key topics",
    desc: "Upload a court transcript and Harvey will produce a summary of the key topics discussed in each w…",
    kind: "Output",
    steps: "5 steps",
    category: "Litigation",
  },
  {
    id: "analyze-deposition-transcript-key-topics",
    title: "Analyze a deposition transcript for key topics",
    desc: "Upload a deposition transcript and Harvey will produce a summary of the key topics discussed in…",
    kind: "Output",
    steps: "5 steps",
    category: "Litigation",
  },

  // Transactional
  {
    id: "transcribe-audio-to-text",
    title: "Transcribe audio to text",
    desc: "Upload an audio file, and Harvey will generate a text transcription.",
    kind: "Output",
    steps: "5 steps",
    category: "Transactional",
  },
  {
    id: "summarize-interview-calls",
    title: "Summarize interview calls",
    desc: "Upload a call audio file, and Harvey will summarize key points.",
    kind: "Output",
    steps: "5 steps",
    category: "Transactional",
  },
  {
    id: "check-diligence-request-list",
    title: "Check a diligence request list",
    desc: "Upload a data room document and a diligence request list, and Harvey will determine whether t…",
    kind: "Review",
    steps: "3 steps",
    category: "Transactional",
  },

  // Financial services
  {
    id: "generate-post-closing-timeline",
    title: "Generate a post-closing timeline",
    desc: "Upload an agreement and Harvey will generate a timeline of post-closing obligations.",
    kind: "Review",
    steps: "3 steps",
    category: "Financial services",
  },
  {
    id: "generate-diligence-insights",
    title: "Generate diligence insights",
    desc: "Provide due diligence documents and a topic, and Harvey will synthesize diligence insights across…",
    kind: "Output",
    steps: "3 steps",
    category: "Financial services",
  },
  {
    id: "extract-terms-credit-agreements",
    title: "Extract terms from credit agreements",
    desc: "Upload credit agreements, and Harvey will generate a table containing key terms from each document…",
    kind: "Review",
    steps: "4 steps",
    category: "Financial services",
  },
  {
    id: "extract-terms-stock-purchase-agreements",
    title: "Extract terms from stock purchase agreements",
    desc: "Upload stock purchase agreements, and Harvey will generate a table containing key terms from e…",
    kind: "Review",
    steps: "2 steps",
    category: "Financial services",
  },
  {
    id: "extract-terms-supply-agreements",
    title: "Extract terms from supply agreements",
    desc: "Upload supply agreements, and Harvey will generate a table containing key terms from each…",
    kind: "Review",
    steps: "2 steps",
    category: "Financial services",
  },
];

function kindIcon(kind: Workflow["kind"], steps: string) {
  const label = steps ? `${kind} · ${steps}` : kind;
  if (kind === "Review") {
    return (
      <span className="wf-meta flex items-center gap-6 text-[11px] tracking-[-0.004em] text-meta">
        {reviewIcon} {label}
      </span>
    );
  }
  if (kind === "Draft") {
    return (
      <span className="wf-meta flex items-center gap-6 text-[11px] tracking-[-0.004em] text-meta">
        {draftIcon} {label}
      </span>
    );
  }
  return (
    <span className="wf-meta flex items-center gap-6 text-[11px] tracking-[-0.004em] text-meta">
      {outputIcon} {label}
    </span>
  );
}

export default function WorkflowsPage() {
  const router = useRouter();
  const [workflows, setWorkflows] = React.useState<Workflow[]>(DEFAULT_WORKFLOWS);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [outputFilter, setOutputFilter] = React.useState<string>("all");
  const [practiceFilter, setPracticeFilter] = React.useState<string>("all");
  const [outputMenuOpen, setOutputMenuOpen] = React.useState(false);
  const [practiceMenuOpen, setPracticeMenuOpen] = React.useState(false);

  // Create workflow modal
  const [createModalOpen, setCreateModalOpen] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [newCategory, setNewCategory] = React.useState<Workflow["category"]>("Litigation");
  const [newKind, setNewKind] = React.useState<Workflow["kind"]>("Review");
  const [creating, setCreating] = React.useState(false);

  // Fetch real workflows from API
  React.useEffect(() => {
    fetch("/api/workflows", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.workflows && data.workflows.length > 0) {
          const customWfs: Workflow[] = data.workflows.map((w: any) => {
            const def = w.definition ?? {};
            return {
              id: w.id,
              title: w.name,
              desc: def.description || "Custom firm workflow.",
              kind: def.kind || "Review",
              steps: def.steps ? `${Array.isArray(def.steps) ? def.steps.length : def.steps} steps` : "3 steps",
              category: def.category || "Litigation",
            };
          });

          // Combine with templates
          const combined = [...customWfs];
          for (const def of DEFAULT_WORKFLOWS) {
            if (!combined.some((item) => item.title.toLowerCase() === def.title.toLowerCase())) {
              combined.push(def);
            }
          }
          setWorkflows(combined);
        }
      })
      .catch(() => {});
  }, []);

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/workflows", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newTitle.trim(),
          definition: {
            description: newDesc.trim() || `Workflow for ${newTitle.trim()}`,
            category: newCategory,
            kind: newKind,
            steps: [
              { num: 1, name: "Intake documents", dur: "1–2 min", desc: "Harvey retrieves and parses input agreements." },
              { num: 2, name: "Extract analysis", dur: "2–3 min", desc: "Runs model inference across permitted chunks." },
              { num: 3, name: "Produce report", dur: "1 min", desc: "Builds grounded outputs with cell citations." },
            ],
          },
        }),
      });
      const data = await res.json();
      setCreateModalOpen(false);
      setNewTitle("");
      setNewDesc("");
      if (data?.workflow?.id) {
        router.push(`/workflows/${data.workflow.id}`);
      }
    } catch {
      setCreateModalOpen(false);
    } finally {
      setCreating(false);
    }
  };

  // Filter workflows
  const filtered = workflows.filter((w) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!w.title.toLowerCase().includes(q) && !w.desc.toLowerCase().includes(q)) return false;
    }
    if (outputFilter !== "all" && w.kind.toLowerCase() !== outputFilter.toLowerCase()) return false;
    if (practiceFilter !== "all" && w.category.toLowerCase() !== practiceFilter.toLowerCase()) return false;
    return true;
  });

  const litigationWfs = filtered.filter((w) => w.category === "Litigation");
  const transactionalWfs = filtered.filter((w) => w.category === "Transactional");
  const financialWfs = filtered.filter((w) => w.category === "Financial services");

  const isFiltered = searchQuery.trim() !== "" || outputFilter !== "all" || practiceFilter !== "all";

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[30px_20px_32px] min-[901px]:p-[48px_47px_40px_32px]">
      <div className="head flex items-start flex-wrap max-[900px]:gap-14 min-[901px]:gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Workflows
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Use specialized workflows to tackle complex matters
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateModalOpen(true)}
          className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium tracking-[-0.006em] whitespace-nowrap hover:bg-hover-dark max-[900px]:ml-0 min-[901px]:ml-auto"
        >
          {createIcon}
          Create workflow
        </button>
      </div>

      <div className="filters relative flex items-center flex-wrap min-[901px]:flex-nowrap gap-8 mt-11">
        {/* Output Filter Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOutputMenuOpen(!outputMenuOpen);
              setPracticeMenuOpen(false);
            }}
            className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 bg-white text-[12.5px] tracking-[-0.005em] text-ink hover:bg-hover-ghost-bg hover:border-hover-ghost-border"
          >
            {outputFilter === "all" ? "Output" : `Output: ${outputFilter}`}
            {filterIcon}
          </button>
          {outputMenuOpen && (
            <div className="absolute left-0 top-[34px] z-30 w-[140px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4">
              {["all", "Review", "Draft", "Output"].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setOutputFilter(val);
                    setOutputMenuOpen(false);
                  }}
                  className={`w-full text-left px-10 py-6 text-[12.5px] hover:bg-fill ${
                    outputFilter === val ? "font-semibold text-ink" : "text-ink2"
                  }`}
                >
                  {val === "all" ? "All outputs" : val}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Practice Area Filter Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setPracticeMenuOpen(!practiceMenuOpen);
              setOutputMenuOpen(false);
            }}
            className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 bg-white text-[12.5px] tracking-[-0.005em] text-ink hover:bg-hover-ghost-bg hover:border-hover-ghost-border"
          >
            {practiceFilter === "all" ? "Practice area" : `Area: ${practiceFilter}`}
            {filterIcon}
          </button>
          {practiceMenuOpen && (
            <div className="absolute left-0 top-[34px] z-30 w-[160px] bg-white border border-line rounded-8 shadow-[0_4px_16px_rgba(16,15,12,0.08)] py-4">
              {["all", "Litigation", "Transactional", "Financial services"].map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => {
                    setPracticeFilter(area);
                    setPracticeMenuOpen(false);
                  }}
                  className={`w-full text-left px-10 py-6 text-[12.5px] hover:bg-fill ${
                    practiceFilter === area ? "font-semibold text-ink" : "text-ink2"
                  }`}
                >
                  {area === "all" ? "All practice areas" : area}
                </button>
              ))}
            </div>
          )}
        </div>

        {isFiltered && (
          <button
            type="button"
            onClick={() => {
              setOutputFilter("all");
              setPracticeFilter("all");
              setSearchQuery("");
            }}
            className="text-[12px] text-meta hover:text-ink underline ml-4"
          >
            Reset
          </button>
        )}

        {/* Search Input */}
        <label className="search flex items-center gap-8 h-[30px] px-10 bg-fill rounded-8 text-meta max-[900px]:w-full max-[900px]:ml-0 min-[901px]:w-[337px] min-[901px]:max-w-full min-[901px]:ml-auto">
          {searchIcon}
          <input
            type="text"
            placeholder="Search workflows"
            aria-label="Search workflows"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink placeholder-input-placeholder"
          />
        </label>
      </div>

      {/* Litigation Section */}
      {litigationWfs.length > 0 && (
        <section className="wf-section mt-13">
          <h2 className="sec mb-[20px] text-[13px] font-medium tracking-[-0.006em] text-ink">Litigation</h2>
          <div className="wf-grid grid grid-cols-1 sm:grid-cols-2 min-[1151px]:grid-cols-4 gap-16">
            {litigationWfs.map((w) => (
              <article
                key={w.id}
                onClick={() => router.push(`/workflows/${w.id}`)}
                className="wf-card bg-card rounded-8 p-[19px_17px_15px] h-[127px] flex flex-col cursor-pointer hover:bg-hover-ghost-bg transition-colors duration-[120ms]"
              >
                <h3 className="m-0 text-[13px] font-semibold tracking-[-0.012em] leading-[1.25] text-ink truncate">
                  {w.title}
                </h3>
                <p className="mt-8 text-[11.4px] leading-[15.5px] tracking-[-0.004em] text-meta line-clamp-2">
                  {w.desc}
                </p>
                <div className="wf-foot mt-auto flex items-center justify-between">
                  {kindIcon(w.kind, w.steps)}
                  <span className="wf-avatar w-[18px] h-[18px] rounded-5 bg-avatar-dark-bg text-avatar-dark-text text-[7.5px] font-semibold tracking-[0.02em] flex items-center justify-center">
                    WL
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Transactional Section */}
      {transactionalWfs.length > 0 && (
        <section className="wf-section mt-13">
          <h2 className="sec mb-[20px] text-[13px] font-medium tracking-[-0.006em] text-ink">Transactional</h2>
          <div className="wf-grid grid grid-cols-1 sm:grid-cols-2 min-[1151px]:grid-cols-4 gap-16">
            {transactionalWfs.map((w) => (
              <article
                key={w.id}
                onClick={() => router.push(`/workflows/${w.id}`)}
                className="wf-card bg-card rounded-8 p-[19px_17px_15px] h-[127px] flex flex-col cursor-pointer hover:bg-hover-ghost-bg transition-colors duration-[120ms]"
              >
                <h3 className="m-0 text-[13px] font-semibold tracking-[-0.012em] leading-[1.25] text-ink truncate">
                  {w.title}
                </h3>
                <p className="mt-8 text-[11.4px] leading-[15.5px] tracking-[-0.004em] text-meta line-clamp-2">
                  {w.desc}
                </p>
                <div className="wf-foot mt-auto flex items-center justify-between">
                  {kindIcon(w.kind, w.steps)}
                  <span className="wf-avatar w-[18px] h-[18px] rounded-5 bg-avatar-dark-bg text-avatar-dark-text text-[7.5px] font-semibold tracking-[0.02em] flex items-center justify-center">
                    WL
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Financial Services Section */}
      {financialWfs.length > 0 && (
        <section className="wf-section mt-13">
          <h2 className="sec mb-[20px] text-[13px] font-medium tracking-[-0.006em] text-ink">Financial services</h2>
          <div className="wf-grid grid grid-cols-1 sm:grid-cols-2 min-[1151px]:grid-cols-4 gap-16">
            {financialWfs.map((w) => (
              <article
                key={w.id}
                onClick={() => router.push(`/workflows/${w.id}`)}
                className="wf-card bg-card rounded-8 p-[19px_17px_15px] h-[127px] flex flex-col cursor-pointer hover:bg-hover-ghost-bg transition-colors duration-[120ms]"
              >
                <h3 className="m-0 text-[13px] font-semibold tracking-[-0.012em] leading-[1.25] text-ink truncate">
                  {w.title}
                </h3>
                <p className="mt-8 text-[11.4px] leading-[15.5px] tracking-[-0.004em] text-meta line-clamp-2">
                  {w.desc}
                </p>
                <div className="wf-foot mt-auto flex items-center justify-between">
                  {kindIcon(w.kind, w.steps)}
                  <span className="wf-avatar w-[18px] h-[18px] rounded-5 bg-avatar-dark-bg text-avatar-dark-text text-[7.5px] font-semibold tracking-[0.02em] flex items-center justify-center">
                    WL
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {filtered.length === 0 && (
        <div className="py-48 text-center text-meta text-[13px]">
          No workflows found matching your criteria.
        </div>
      )}

      {/* Create Workflow Modal */}
      <Dialog
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create specialized workflow"
        width={480}
      >
        <form onSubmit={handleCreateWorkflow} className="flex flex-col gap-14 mt-12">
          <div>
            <label className="block text-[12px] font-medium text-ink2 mb-6">Workflow name</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Extract covenants from loan agreements"
              className="w-full h-[34px] px-11 border border-line rounded-8 text-[13px] text-ink outline-none focus:border-ink"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ink2 mb-6">Description</label>
            <textarea
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="What this workflow reads, checks, and generates..."
              className="w-full p-[8px_11px] border border-line rounded-8 text-[13px] text-ink outline-none focus:border-ink resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-12">
            <div>
              <label className="block text-[12px] font-medium text-ink2 mb-6">Practice area</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as any)}
                className="w-full h-[34px] px-10 border border-line rounded-8 text-[13px] text-ink bg-white outline-none"
              >
                <option value="Litigation">Litigation</option>
                <option value="Transactional">Transactional</option>
                <option value="Financial services">Financial services</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-ink2 mb-6">Output type</label>
              <select
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as any)}
                className="w-full h-[34px] px-10 border border-line rounded-8 text-[13px] text-ink bg-white outline-none"
              >
                <option value="Review">Review table</option>
                <option value="Draft">Draft document</option>
                <option value="Output">Analysis / Summary</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-8 mt-12 pt-12 border-t border-line">
            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="h-[30px] px-12 rounded-6 border border-line text-[12.5px] font-medium text-ink2 hover:bg-fill"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating || !newTitle.trim()}
              className="h-[30px] px-12 rounded-6 bg-ink text-white text-[12.5px] font-medium hover:bg-hover-dark"
            >
              {creating ? "Creating…" : "Create workflow"}
            </button>
          </div>
        </form>
      </Dialog>
    </main>
  );
}
