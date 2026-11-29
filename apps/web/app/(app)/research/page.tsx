"use client";

import * as React from "react";
import { Button, Input, Pill } from "@harvey/ui";

type SourceType = "case_law" | "statute" | "regulation" | "sec";

interface LegalSourceItem {
  id: string;
  provider: string;
  name: string;
  type: SourceType;
  jurisdiction: string;
  enabled: boolean;
  configured: boolean;
  freshness: "current" | "stale";
  last_updated: string | null;
}

interface Passage {
  id: string;
  sourceId: string;
  provider: string;
  sourceName: string;
  type: SourceType;
  jurisdiction: string;
  title: string;
  citation: string;
  pinCite?: string;
  snippet: string;
  url?: string;
  freshness: "current" | "stale";
  lastUpdated: string | null;
}

interface WarningItem {
  source_id: string;
  source_name: string;
  provider: string;
  code: string;
  message: string;
}

interface CiteCheckItem {
  citation: string;
  quote?: string;
  status: "verified" | "needs_review" | "issue_found";
  reason: string;
}

const SOURCE_TYPES: Array<{ value: SourceType; label: string }> = [
  { value: "case_law", label: "Case law" },
  { value: "statute", label: "Statutes" },
  { value: "regulation", label: "Regulations" },
  { value: "sec", label: "SEC filings" },
];

export default function LegalResearchPage() {
  const [query, setQuery] = React.useState("");
  const [jurisdiction, setJurisdiction] = React.useState("");
  const [selectedTypes, setSelectedTypes] = React.useState<SourceType[]>([]);
  const [sources, setSources] = React.useState<LegalSourceItem[]>([]);
  const [jurisdictions, setJurisdictions] = React.useState<Array<{ code: string; enabled: boolean }>>([]);
  const [results, setResults] = React.useState<Passage[]>([]);
  const [warnings, setWarnings] = React.useState<WarningItem[]>([]);
  const [memorandum, setMemorandum] = React.useState<string | null>(null);
  const [citeChecks, setCiteChecks] = React.useState<CiteCheckItem[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [memoLoading, setMemoLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [hasSearched, setHasSearched] = React.useState(false);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/legal-research/sources", { credentials: "include", cache: "no-store" }).then((r) => r.json()),
      fetch("/api/legal-research/jurisdictions", { credentials: "include", cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([srcData, jurData]) => {
        setSources(srcData.sources ?? []);
        setJurisdictions(jurData.jurisdictions ?? []);
      })
      .catch(() => setError("Could not load legal research sources."));
  }, []);

  function toggleType(t: SourceType) {
    setSelectedTypes((prev) => (prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]));
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setLoading(true);
    setError(null);
    setMemorandum(null);
    setCiteChecks([]);
    setHasSearched(true);
    try {
      const res = await fetch("/api/legal-research/search", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: query.trim(),
          ...(jurisdiction ? { jurisdiction } : {}),
          ...(selectedTypes.length > 0 ? { source_types: selectedTypes } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResults([]);
        setWarnings([]);
        setError(data.error?.message ?? "Legal research search failed.");
        return;
      }
      setResults(data.results ?? []);
      setWarnings(data.warnings ?? []);
    } catch {
      setError("Failed to reach legal research service.");
    } finally {
      setLoading(false);
    }
  }

  async function handleMemorandum() {
    if (query.trim().length < 2) return;
    setMemoLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/legal-research/memorandum", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: query.trim(),
          ...(jurisdiction ? { jurisdiction } : {}),
          ...(selectedTypes.length > 0 ? { source_types: selectedTypes } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message ?? "Could not generate memorandum.");
        return;
      }
      setMemorandum(data.memorandum ?? null);
      setCiteChecks(data.cite_check ?? []);
      setWarnings(data.warnings ?? []);
    } catch {
      setError("Failed to generate memorandum.");
    } finally {
      setMemoLoading(false);
    }
  }

  async function handleCiteCheck(passage: Passage) {
    setError(null);
    try {
      const res = await fetch("/api/legal-research/cite-check", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claims: [{ citation: passage.citation, quote: passage.snippet.slice(0, 140) }],
          passages: [passage],
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCiteChecks(data.checks ?? []);
      }
    } catch {
      setError("Cite check failed.");
    }
  }

  return (
    <div className="mx-auto max-w-[1220px] px-4 py-8 sm:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26.5px] font-semibold tracking-[-0.02em] text-ink">Legal Research</h1>
          <p className="mt-1 text-[13.5px] text-meta">
            Search workspace-enabled case law, statutes, regulations, and SEC authorities with pin-point citations.
          </p>
        </div>
        <div className="text-[11.5px] text-meta">
          {sources.filter((s) => s.enabled).length} enabled source{sources.filter((s) => s.enabled).length === 1 ? "" : "s"}
        </div>
      </div>

      <form onSubmit={handleSearch} className="mb-6 rounded-[10px] border border-line bg-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search case law, statutes, or regulations (e.g. Revlon fiduciary duties Delaware)"
              aria-label="Legal research query"
            />
          </div>
          <select
            value={jurisdiction}
            onChange={(e) => setJurisdiction(e.target.value)}
            aria-label="Jurisdiction"
            className="h-[38px] rounded-[8px] border border-line bg-white px-3 text-[13.5px] text-ink"
          >
            <option value="">All jurisdictions</option>
            {jurisdictions.map((j) => (
              <option key={j.code} value={j.code}>
                {j.code}
              </option>
            ))}
          </select>
          <Button type="submit" disabled={loading || query.trim().length < 2}>
            {loading ? "Searching..." : "Search"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={memoLoading || query.trim().length < 2}
            onClick={handleMemorandum}
          >
            {memoLoading ? "Drafting..." : "Draft memo"}
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11.5px] font-medium text-meta">Sources:</span>
          {SOURCE_TYPES.map((st) => {
            const active = selectedTypes.includes(st.value);
            return (
              <button
                key={st.value}
                type="button"
                onClick={() => toggleType(st.value)}
                className={`rounded-[6px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                  active ? "border-ink bg-ink text-white" : "border-line bg-fill text-ink2 hover:border-ink2"
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>
      </form>

      {error && (
        <div className="mb-5 rounded-[8px] border border-red bg-card px-4 py-3 text-[13.5px] text-red">
          {error}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="mb-5 space-y-2 rounded-[8px] border border-amber bg-card px-4 py-3 text-[13px] text-amber">
          {warnings.map((w) => (
            <div key={`${w.source_id}-${w.code}`}>
              <strong>{w.source_name}</strong> ({w.provider}): {w.message}
            </div>
          ))}
        </div>
      )}

      {citeChecks.length > 0 && (
        <div className="mb-6 rounded-[10px] border border-line bg-card p-4">
          <h2 className="mb-2 text-[12.5px] font-semibold text-ink">Cite Check</h2>
          <div className="space-y-2">
            {citeChecks.map((c, idx) => (
              <div key={`${c.citation}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-[13px]">
                <div>
                  <span className="font-medium text-ink">{c.citation}</span>
                  <span className="ml-2 text-meta">{c.reason}</span>
                </div>
                <Pill variant={c.status === "verified" ? "green" : c.status === "needs_review" ? "amber" : "red"}>
                  {c.status.replace("_", " ")}
                </Pill>
              </div>
            ))}
          </div>
        </div>
      )}

      {memorandum && (
        <div className="mb-6 rounded-[10px] border border-line bg-card p-5">
          <h2 className="mb-2 text-[12.5px] font-semibold text-ink">Research Memorandum</h2>
          <div className="whitespace-pre-wrap text-[13.5px] leading-[1.5] text-ink2">{memorandum}</div>
        </div>
      )}

      {!loading && hasSearched && results.length === 0 && !error && (
        <div className="rounded-[10px] border border-line bg-card px-6 py-8 text-center text-[13.5px] text-meta">
          No authorities returned for this query. Check source configuration or broaden your jurisdiction filter.
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-3">
          {results.map((r) => (
            <div key={r.id} className="rounded-[10px] border border-line bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-semibold text-ink">{r.title}</h3>
                  <div className="mt-0.5 text-[12.5px] text-ink2">
                    {r.citation}
                    {r.pinCite ? ` (${r.pinCite})` : ""}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex h-[20px] items-center rounded-[5px] border border-line bg-fill px-[7px] text-[11px] font-medium text-ink2">
                    {r.jurisdiction}
                  </span>
                  <span className="inline-flex h-[20px] items-center rounded-[5px] border border-line bg-fill px-[7px] text-[11px] font-medium text-ink2">
                    {r.type.replace("_", " ")}
                  </span>
                  <Pill variant={r.freshness === "current" ? "green" : "amber"}>{r.freshness}</Pill>
                </div>
              </div>
              <p className="mt-2 text-[13.5px] leading-[1.45] text-ink2">{r.snippet}</p>
              <div className="mt-3 flex items-center justify-between text-[11.5px] text-meta">
                <span>Source: {r.sourceName}</span>
                <Button type="button" size="sm" variant="ghost" onClick={() => handleCiteCheck(r)}>
                  Cite Check
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
