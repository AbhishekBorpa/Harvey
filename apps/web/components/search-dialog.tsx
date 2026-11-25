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

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResult[]>([]);
  const [loading, setLoading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setQuery("");
    // The dialog focuses its close button; move focus to the search field.
    requestAnimationFrame(() => inputRef.current?.focus());

    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch("/api/matters", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { matters: [] })).catch(() => ({ matters: [] })),
      fetch("/api/documents", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { documents: [] })).catch(() => ({ documents: [] })),
      fetch("/api/threads", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { threads: [] })).catch(() => ({ threads: [] })),
    ])
      .then(([mData, dData, tData]) => {
        if (cancelled) return;
        const next: SearchResult[] = [];
        for (const m of mData.matters ?? []) {
          next.push({
            title: m.name,
            meta: `Matter · ${m.status ?? "Active"}`,
            href: `/vault/matters/${m.id}`,
            group: "Matters",
          });
        }
        for (const d of dData.documents ?? []) {
          next.push({
            title: d.name,
            meta: `Document · ${d.matterName ?? "Vault"}`,
            href: `/documents/${d.id}`,
            group: "Documents",
          });
        }
        for (const t of tData.threads ?? []) {
          next.push({
            title: t.title || "Untitled conversation",
            meta: "Thread",
            href: `/threads/${t.id}`,
            group: "Threads",
          });
        }
        setResults(next);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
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
      {loading ? (
        <div className="py-[24px] text-center text-[13px] text-meta">Searching workspace…</div>
      ) : matches.length === 0 ? (
        <EmptyState text={query ? `No results for “${query}”.` : "No matters, documents, or threads yet."} />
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
