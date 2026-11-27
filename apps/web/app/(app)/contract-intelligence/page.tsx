"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@harvey/ui";

type Matter = { id: string; name: string; client?: string };
type Category = { category: string; coverageCount: number; totalDocuments: number; outlierCount: number; dominantValue: string | null };
type Match = {
  documentId: string;
  documentName: string;
  category: string;
  found: boolean;
  page: number | null;
  excerpt: string | null;
  normalizedValue: string | null;
  isOutlier: boolean;
  outlierReason: string | null;
};
type Folder = { name: string; count: number; documentIds: string[] };

export default function ContractIntelligencePage() {
  const [matters, setMatters] = React.useState<Matter[]>([]);
  const [matterId, setMatterId] = React.useState("");
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [matches, setMatches] = React.useState<Match[]>([]);
  const [folders, setFolders] = React.useState<Folder[]>([]);
  const [analyzing, setAnalyzing] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [outliersOnly, setOutliersOnly] = React.useState(false);
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    fetch("/api/matters", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        const list = (d.matters ?? []) as Matter[];
        setMatters(list);
        if (list.length > 0) setMatterId(list[0].id);
      })
      .catch(() => setError("Could not load matters."));
  }, []);

  const analyze = React.useCallback(async () => {
    if (!matterId) return;
    setAnalyzing(true);
    setError(null);
    setStatus(null);
    setFolders([]);
    try {
      // Fetch per-matter clause benchmarks and classification via the existing
      // permission-scoped endpoints; "all" aggregates across permitted matters.
      const targets = matterId === "all" ? matters.slice(0, 12) : matters.filter((m) => m.id === matterId);
      const results = await Promise.all(targets.map(async (m) => {
        const [clauseRes, classifyRes] = await Promise.all([
          fetch(`/api/matters/${m.id}/clauses`, { credentials: "include", cache: "no-store" }),
          fetch(`/api/matters/${m.id}/documents/classify`, {
            method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}",
          }),
        ]);
        const clauseData = await clauseRes.json();
        const classifyData = await classifyRes.json();
        if (!clauseRes.ok) throw new Error(clauseData.error?.message ?? "Clause analysis failed");
        return {
          categories: (clauseData.categories ?? []) as Category[],
          matches: (clauseData.matches ?? []) as Match[],
          folders: (classifyData.folders ?? []) as Folder[],
        };
      }));

      // Merge category summaries across matters
      const catMap = new Map<string, Category>();
      for (const r of results) {
        for (const c of r.categories) {
          const existing = catMap.get(c.category);
          if (existing) {
            existing.coverageCount += c.coverageCount;
            existing.totalDocuments += c.totalDocuments;
            existing.outlierCount += c.outlierCount;
          } else {
            catMap.set(c.category, { ...c });
          }
        }
      }
      setCategories([...catMap.values()]);
      setMatches(results.flatMap((r) => r.matches));

      const folderMap = new Map<string, number>();
      for (const r of results) for (const f of r.folders) folderMap.set(f.name, (folderMap.get(f.name) ?? 0) + f.count);
      setFolders([...folderMap.entries()].map(([name, count]) => ({ name, count, documentIds: [] })).sort((a, b) => b.count - a.count));

      const label = matterId === "all" ? `${targets.length} matters` : (matters.find((m) => m.id === matterId)?.name ?? "matter");
      setStatus(`Analyzed ${new Set(results.flatMap((r) => r.matches.map((m) => m.documentId))).size} contract(s) across ${label}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      setAnalyzing(false);
    }
  }, [matterId, matters]);

  React.useEffect(() => { void analyze(); }, [analyze]);

  const filtered = React.useMemo(() => matches.filter((m) => {
    if (categoryFilter !== "all" && m.category !== categoryFilter) return false;
    if (outliersOnly && !m.isOutlier) return false;
    if (query && !`${m.documentName} ${m.category} ${m.excerpt ?? ""} ${m.normalizedValue ?? ""}`.toLowerCase().includes(query.toLowerCase())) return false;
    return m.found;
  }), [matches, categoryFilter, outliersOnly, query]);

  const outlierCount = matches.filter((m) => m.isOutlier).length;
  const contractCount = new Set(matches.filter((m) => m.found).map((m) => m.documentId)).size;

  const exportCsv = () => {
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Document", "Clause", "Position", "Outlier", "Reason", "Page", "Excerpt"].join(","),
      ...filtered.map((m) => [m.documentName, m.category, m.normalizedValue, m.isOutlier, m.outlierReason, m.page, m.excerpt].map(escape).join(",")),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "contract-intelligence.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[40px_40px_48px]">
      <header className="flex items-start justify-between gap-20 pb-20 border-b border-line">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Contract Intelligence</h1>
          <p className="mt-8 text-[13.5px] text-meta max-w-[760px]">
            Benchmark clauses across your contracts, spot deviations from portfolio norms, and organize a Vault by document type — every finding linked to its source page.
          </p>
        </div>
        <div className="flex items-center gap-8">
          <Button variant="ghost" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>Export CSV</Button>
          <Button variant="dark" size="sm" onClick={() => void analyze()} disabled={analyzing || !matterId}>{analyzing ? "Analyzing…" : "Re-analyze"}</Button>
        </div>
      </header>

      {error && <div role="alert" className="mt-16 p-12 rounded-8 border border-red bg-card text-[12.5px] text-red flex items-center justify-between"><span>{error}</span><button type="button" onClick={() => setError(null)} className="underline text-[11px]">Dismiss</button></div>}
      {status && <div role="status" className="mt-16 p-12 rounded-8 border border-line bg-fill text-[12.5px] text-meta flex items-center justify-between"><span>{status}</span><button type="button" onClick={() => setStatus(null)} className="underline text-[11px]">Dismiss</button></div>}

      <div className="mt-20 flex flex-wrap items-center gap-10">
        <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
          Scope
          <select value={matterId} onChange={(e) => setMatterId(e.target.value)} className="h-[32px] min-w-[260px] rounded-6 border border-line px-10 text-[12.5px] text-ink outline-none bg-white">
            {matters.length === 0 && <option value="">No matters</option>}
            {matters.length > 1 && <option value="all">All matters (portfolio)</option>}
            {matters.map((m) => <option key={m.id} value={m.id}>{m.name}{m.client ? ` — ${m.client}` : ""}</option>)}
          </select>
        </label>
        <span className="text-[11px] text-meta mt-[19px]">Portfolio view analyzes up to 12 permitted matters.</span>
      </div>

      {analyzing ? (
        <div className="mt-20 border border-line rounded-10 p-24 bg-white text-center text-[12.5px] text-meta">Scanning indexed contracts for clause positions…</div>
      ) : (
        <>
          <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { value: contractCount, label: "Contracts analyzed" },
              { value: categories.length, label: "Clause categories" },
              { value: categories.reduce((a, c) => a + c.coverageCount, 0), label: "Clauses found" },
              { value: outlierCount, label: "Deviations flagged", danger: outlierCount > 0 },
            ].map((s) => (
              <div key={s.label} className="border border-line rounded-10 bg-white p-12">
                <div className={`text-[16px] font-semibold ${s.danger ? "text-red" : "text-ink"}`}>{s.value}</div>
                <div className="text-[11px] text-meta">{s.label}</div>
              </div>
            ))}
          </div>

          {categories.length > 0 && (
            <div className="mt-20 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {categories.map((c) => (
                <button key={c.category} type="button" onClick={() => setCategoryFilter(categoryFilter === c.category ? "all" : c.category)} className={`border border-line rounded-10 bg-white p-12 text-left transition-colors ${categoryFilter === c.category ? "bg-fill border-border-selected" : "hover:bg-card"}`}>
                  <div className="flex items-center justify-between gap-6">
                    <span className="text-[12px] font-semibold text-ink">{c.category}</span>
                    {c.outlierCount > 0 && <span className="px-6 py-0.5 rounded-full bg-chip-pdf text-red text-[10px] font-semibold">{c.outlierCount} outlier{c.outlierCount === 1 ? "" : "s"}</span>}
                  </div>
                  <div className="mt-6 text-[11.5px] text-meta">Coverage {c.coverageCount}/{c.totalDocuments}{c.dominantValue ? ` · Norm: ${c.dominantValue}` : ""}</div>
                </button>
              ))}
            </div>
          )}

          {folders.length > 0 && (
            <section className="mt-20 rounded-10 border border-line bg-white p-16">
              <h2 className="m-0 mb-12 text-[13px] font-semibold text-ink">Vault organization by document type</h2>
              <div className="flex flex-wrap gap-8">
                {folders.map((f) => (
                  <span key={f.name} className="inline-flex items-center gap-6 px-10 py-6 rounded-6 bg-card border border-line text-[11.5px] text-ink2">
                    {f.name} <span className="text-faint">{f.count}</span>
                  </span>
                ))}
              </div>
            </section>
          )}

          {matches.length > 0 && (
            <div className="mt-20 flex flex-wrap items-center gap-8">
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search clauses or excerpts…" className="h-[30px] w-[260px] rounded-6 border border-line px-10 text-[12px] text-ink outline-none focus:border-input-focus-border" />
              <div className="flex items-center gap-6">
                <button type="button" onClick={() => setCategoryFilter("all")} className={`h-[26px] px-10 rounded-6 text-[11.5px] border ${categoryFilter === "all" ? "bg-ink text-white border-ink" : "bg-white text-ink2 border-line hover:bg-card"}`}>All clauses</button>
                {Array.from(new Set(matches.map((m) => m.category))).slice(0, 6).map((c) => (
                  <button key={c} type="button" onClick={() => setCategoryFilter(c)} className={`h-[26px] px-10 rounded-6 text-[11.5px] border ${categoryFilter === c ? "bg-ink text-white border-ink" : "bg-white text-ink2 border-line hover:bg-card"}`}>{c}</button>
                ))}
              </div>
              <button type="button" onClick={() => setOutliersOnly(!outliersOnly)} className={`h-[26px] px-10 rounded-6 text-[11.5px] border ${outliersOnly ? "bg-chip-pdf text-red border-line" : "bg-white text-ink2 border-line hover:bg-card"}`}>Deviations only</button>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="mt-20 border border-line rounded-10 p-24 bg-white text-center text-[12.5px] text-meta">
              No indexed contract clauses found. Upload and ingest contracts into the selected matter, then re-analyze.
            </div>
          ) : (
            <div className="mt-20 border border-line rounded-10 bg-white overflow-hidden">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="h-[38px] border-b border-line bg-card text-[11.5px] font-semibold text-meta">
                    <th className="px-12">Document</th>
                    <th className="px-12">Clause</th>
                    <th className="px-12">Position</th>
                    <th className="px-12">Excerpt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-[12px]">
                  {filtered.map((m) => (
                    <tr key={`${m.documentId}-${m.category}`} className="align-top hover:bg-hover-ghost-bg">
                      <td className="px-12 py-10 font-medium text-ink whitespace-nowrap">
                        <Link href={`/documents/${m.documentId}${m.page ? `?page=${m.page}` : ""}`} className="hover:underline">{m.documentName}</Link>
                        {m.page && <div className="text-[11px] text-meta font-normal">p. {m.page}</div>}
                      </td>
                      <td className="px-12 py-10 text-ink2 whitespace-nowrap">{m.category}</td>
                      <td className="px-12 py-10 whitespace-nowrap">
                        <span className={`px-6 py-1 rounded-full text-[10.5px] font-medium ${m.isOutlier ? "bg-chip-pdf text-red" : "bg-chip-green text-green"}`}>{m.normalizedValue ?? "Found"}</span>
                        {m.outlierReason && <div className="text-[10.5px] text-red mt-3">{m.outlierReason}</div>}
                      </td>
                      <td className="px-12 py-10 text-meta leading-[1.4] max-w-[380px]">{m.excerpt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  );
}
