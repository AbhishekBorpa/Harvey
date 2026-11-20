"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog, EmptyState } from "@harvey/ui";

interface SearchResult {
  title: string;
  meta: string;
  href: string;
  group: string;
}

const results: SearchResult[] = [
  { title: "Statements (A&W)", meta: "Matter · Active", href: "/vault/matters/statements-(a&w)", group: "Matters" },
  { title: "Delta Supply", meta: "Matter · Active", href: "/vault/matters/delta-supply", group: "Matters" },
  { title: "Supply Agreements", meta: "Matter · Active", href: "/vault/matters/supply-agreements", group: "Matters" },
  { title: "Delta Supply Agreement 2024", meta: "Document · PDF · 30 pages", href: "/documents/Delta_Supply_Agreement_2024", group: "Documents" },
  { title: "Master Services Agreement", meta: "Document · DOCX · 14 pages", href: "/documents/Master_Services_Agreement", group: "Documents" },
  { title: "Draft a client alert", meta: "Workflow · Draft · 5 steps", href: "/workflows/1", group: "Workflows" },
  { title: "Generate post-closing timeline", meta: "Workflow · Output · 2 steps", href: "/workflows/2", group: "Workflows" },
  { title: "Extract chronology of key events", meta: "Workflow · Review · 2 steps", href: "/workflows/3", group: "Workflows" },
  { title: "Termination review", meta: "Thread · Yesterday", href: "/threads/thread-3", group: "Threads" },
];

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      // The dialog focuses its close button; move focus to the search field.
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const matches = results.filter((result) =>
    `${result.title} ${result.meta} ${result.group}`.toLowerCase().includes(query.toLowerCase()),
  );

  const select = (result: SearchResult) => {
    router.push(result.href);
    onClose();
  };

  const groups = Array.from(new Set(matches.map((result) => result.group)));

  return (
    <Dialog open={open} onClose={onClose} title="Search Harvey" width={560}>
      <input
        ref={inputRef}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && matches.length > 0) select(matches[0]);
        }}
        placeholder="Search matters, documents, workflows…"
        aria-label="Search Harvey"
        className="w-full h-[36px] px-[12px] border border-line rounded-[8px] bg-fill text-[13.5px] text-ink placeholder:text-meta mb-[12px]"
      />
      {matches.length === 0 ? (
        <EmptyState text={`No results for “${query}”.`} />
      ) : (
        <div className="max-h-[320px] overflow-auto">
          {groups.map((group) => (
            <div key={group} className="mb-[12px]">
              <div className="text-[11.5px] font-semibold text-meta mb-[4px]">{group}</div>
              {matches.filter((result) => result.group === group).map((result) => (
                <button
                  key={result.title}
                  type="button"
                  onClick={() => select(result)}
                  className="w-full h-[38px] px-[8px] rounded-[6px] flex items-center justify-between text-left hover:bg-fill active:bg-hover-card"
                >
                  <span className="text-[13px] text-ink truncate">{result.title}</span>
                  <span className="text-[11.5px] text-meta ml-[12px] shrink-0">{result.meta}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}
