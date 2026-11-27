"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@harvey/ui";

type Draft = {
  id: string;
  name: string;
  matterId: string;
  matterName: string;
  status: string;
  currentVersion: number;
  updatedAt: string;
};

const docIcon = (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
    <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
    <path d="M9.2 2.4v3.6h3.6" />
    <path d="M5.8 8.4h4.4M5.8 10.4h3" />
  </svg>
);

const searchIcon = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
    <circle cx="6.5" cy="6.5" r="4.5" />
    <path d="M10 10l3.8 3.8" />
  </svg>
);

export default function DraftsPage() {
  const [drafts, setDrafts] = React.useState<Draft[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadDrafts = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/drafts", { credentials: "include", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Could not load drafts.");
      setDrafts(data.drafts ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load drafts.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadDrafts();
  }, [loadDrafts]);

  const filteredDrafts = React.useMemo(() => {
    if (!searchQuery.trim()) return drafts;
    const q = searchQuery.toLowerCase();
    return drafts.filter(
      (d) => d.name.toLowerCase().includes(q) || (d.matterName && d.matterName.toLowerCase().includes(q))
    );
  }, [drafts, searchQuery]);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[40px_40px_48px]">
      <header className="flex items-start justify-between gap-20 pb-20 border-b border-line">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Drafts</h1>
          <p className="mt-8 text-[13.5px] text-meta">Saved legal work product, agreements, notices, and version histories.</p>
        </div>
        <div className="flex items-center gap-10">
          <Link href="/drafts/new">
            <Button variant="dark" size="md" className="h-[32px] px-14 rounded-6 font-sans text-[12.5px] font-medium">
              + New draft
            </Button>
          </Link>
        </div>
      </header>

      <div className="flex items-center justify-between gap-16 mt-20 mb-16">
        <div className="relative w-[320px]">
          <span className="absolute left-10 top-1/2 -translate-y-1/2 text-meta">{searchIcon}</span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search drafts or matters…"
            className="w-full h-[32px] pl-32 pr-12 rounded-6 border border-line bg-white text-[13px] text-ink placeholder:text-meta outline-none focus:border-input-focus-border transition-colors"
          />
        </div>
        <span className="text-[12px] text-meta">
          {filteredDrafts.length} {filteredDrafts.length === 1 ? "document" : "documents"}
        </span>
      </div>

      {loading ? (
        <div className="p-32 text-center text-[13.5px] text-meta" role="status">
          <span className="inline-block w-6 h-6 rounded-full bg-meta animate-pulse mr-8 align-middle" />
          Loading drafts…
        </div>
      ) : error ? (
        <div className="mt-24 p-16 rounded-8 bg-cell-badge-error-bg border border-cell-badge-error-border flex items-center justify-between" role="alert">
          <p className="text-[13.5px] text-red m-0">{error}</p>
          <Button variant="ghost" size="sm" onClick={() => void loadDrafts()}>
            Retry
          </Button>
        </div>
      ) : filteredDrafts.length === 0 ? (
        <div className="mt-40 p-48 text-center rounded-10 border border-line bg-card">
          <p className="text-[14px] font-medium text-ink m-0">No drafts found</p>
          <p className="text-[12.5px] text-meta mt-6 mb-16">
            {searchQuery ? "Try a different search query." : "Drafts generated in the assistant or created manually will appear here."}
          </p>
          <Link href="/drafts/new">
            <Button variant="dark" size="sm">Create new draft</Button>
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-10 border border-line bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="h-[38px] border-b border-line bg-card text-[11.5px] font-medium text-meta">
                <th className="px-16 w-[45%]">Draft Document</th>
                <th className="px-16 w-[25%]">Matter</th>
                <th className="px-16 w-[12%]">Version</th>
                <th className="px-16 w-[18%] text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredDrafts.map((draft) => (
                <tr key={draft.id} className="h-[48px] border-b border-line text-[13px] hover:bg-card transition-colors last:border-0">
                  <td className="px-16">
                    <Link
                      className="font-medium text-ink no-underline hover:text-ink hover:underline flex items-center gap-9"
                      href={`/drafts/${draft.id}`}
                    >
                      <span className="w-24 h-24 rounded-5 bg-chip-doc text-blue flex items-center justify-center shrink-0">
                        {docIcon}
                      </span>
                      <span className="truncate">{draft.name}</span>
                    </Link>
                  </td>
                  <td className="px-16 text-ink2">
                    <span className="inline-flex items-center gap-5 px-6 py-1.5 rounded-4 bg-fill text-[11.5px] text-meta font-medium">
                      {draft.matterName || "General Matter"}
                    </span>
                  </td>
                  <td className="px-16">
                    <span className="inline-flex items-center gap-4 px-6 py-1 rounded-full bg-chip-green text-chip-green-text text-[11px] font-medium">
                      v{draft.currentVersion}
                    </span>
                  </td>
                  <td className="px-16 text-right">
                    <Link
                      href={`/drafts/${draft.id}`}
                      className="inline-flex items-center gap-5 h-[26px] px-9 rounded-5 border border-line text-[11.5px] font-medium text-ink2 hover:text-ink hover:bg-card no-underline transition-colors"
                    >
                      Open in editor →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
