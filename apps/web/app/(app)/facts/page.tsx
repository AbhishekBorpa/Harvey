"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@harvey/ui";

type Fact = {
  id: string;
  documentId: string;
  documentName: string;
  page: number;
  eventDate: string | null;
  sortDate: string | null;
  factType: string;
  summary: string;
  entities: string[];
  issues: string[];
  conflictStatus: "none" | "conflict" | "resolved";
  conflictNote: string | null;
  sourceExcerpt: string | null;
};
type Summary = { total: number; dated: number; conflicts: number; entities: string[]; issues: string[] };
type Matter = { id: string; name: string; client?: string };

const FACT_TYPES = ["event", "claim", "obligation", "contradiction"] as const;

export default function FactsChronologiesPage() {
  const [matters, setMatters] = React.useState<Matter[]>([]);
  const [matterId, setMatterId] = React.useState("");
  const [facts, setFacts] = React.useState<Fact[]>([]);
  const [summary, setSummary] = React.useState<Summary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [extracting, setExtracting] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [entityFilter, setEntityFilter] = React.useState<string | null>(null);
  const [conflictsOnly, setConflictsOnly] = React.useState(false);
  const [dateQuery, setDateQuery] = React.useState("");
  const [textQuery, setTextQuery] = React.useState("");
  const [view, setView] = React.useState<"timeline" | "connections">("timeline");
  const [expanded, setExpanded] = React.useState<string | null>(null);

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

  const loadFacts = React.useCallback(async () => {
    if (!matterId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/matters/${matterId}/facts`, { credentials: "include", cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not load facts");
      setFacts(data.facts ?? []);
      setSummary(data.summary ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load facts");
    } finally {
      setLoading(false);
    }
  }, [matterId]);

  React.useEffect(() => { void loadFacts(); }, [loadFacts]);

  const extract = async () => {
    if (!matterId) return;
    setExtracting(true);
    setError(null);
    try {
      const res = await fetch(`/api/matters/${matterId}/facts/extract`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not extract facts");
      setFacts(data.facts ?? []);
      setSummary(data.summary ?? null);
      setStatus(`Extracted ${data.facts?.length ?? 0} facts. ${data.summary?.conflicts ?? 0} conflicts flagged.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not extract facts");
    } finally {
      setExtracting(false);
    }
  };

  const resolveConflict = async (factId: string) => {
    if (!matterId) return;
    try {
      const res = await fetch(`/api/matters/${matterId}/facts/${factId}`, {
        method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conflictStatus: "resolved" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not resolve conflict");
      setStatus("Conflict marked resolved.");
      await loadFacts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not resolve conflict");
    }
  };

  const filtered = React.useMemo(() => facts.filter((f) => {
    if (typeFilter !== "all" && f.factType !== typeFilter) return false;
    if (conflictsOnly && f.conflictStatus !== "conflict") return false;
    if (entityFilter && !f.entities.includes(entityFilter)) return false;
    if (dateQuery && !(f.eventDate ?? "").toLowerCase().includes(dateQuery.toLowerCase())) return false;
    if (textQuery && !f.summary.toLowerCase().includes(textQuery.toLowerCase())) return false;
    return true;
  }), [facts, typeFilter, conflictsOnly, entityFilter, dateQuery, textQuery]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, Fact[]>();
    for (const f of filtered) {
      const key = f.eventDate ?? "Undated";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(f);
    }
    return [...map.entries()];
  }, [filtered]);

  const entityCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const f of facts) for (const e of f.entities) map.set(e, (map.get(e) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [facts]);

  const exportChronology = () => {
    const lines = [`# Chronology — ${matters.find((m) => m.id === matterId)?.name ?? "Matter"}`, ""];
    for (const f of filtered) {
      lines.push(`## ${f.eventDate ?? "Undated"} — ${f.factType}`);
      lines.push(f.summary);
      lines.push(`Source: ${f.documentName} p. ${f.page}${f.entities.length ? ` · Entities: ${f.entities.join(", ")}` : ""}${f.conflictStatus === "conflict" ? ` · CONFLICT: ${f.conflictNote ?? ""}` : ""}`);
      lines.push("");
    }
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chronology.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedMatter = matters.find((m) => m.id === matterId);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[40px_40px_48px]">
      <header className="flex items-start justify-between gap-20 pb-20 border-b border-line">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Facts &amp; Chronologies</h1>
          <p className="mt-8 text-[13.5px] text-meta max-w-[760px]">
            Connect facts across your matter documents into a source-linked chronology. Every fact points back to a document and page.
          </p>
        </div>
        <div className="flex items-center gap-8">
          <Button variant="ghost" size="sm" onClick={exportChronology} disabled={filtered.length === 0}>Export chronology</Button>
          <Button variant="dark" size="sm" onClick={() => void extract()} disabled={!matterId || extracting}>
            {extracting ? "Extracting…" : facts.length > 0 ? "Re-extract facts" : "Extract facts"}
          </Button>
        </div>
      </header>

      {error && <div role="alert" className="mt-16 p-12 rounded-8 border border-red bg-card text-[12.5px] text-red flex items-center justify-between"><span>{error}</span><button type="button" onClick={() => setError(null)} className="underline text-[11px]">Dismiss</button></div>}
      {status && <div role="status" className="mt-16 p-12 rounded-8 border border-line bg-fill text-[12.5px] text-meta flex items-center justify-between"><span>{status}</span><button type="button" onClick={() => setStatus(null)} className="underline text-[11px]">Dismiss</button></div>}

      <div className="mt-20 flex flex-wrap items-center gap-10">
        <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
          Matter
          <select value={matterId} onChange={(e) => { setMatterId(e.target.value); setEntityFilter(null); }} className="h-[32px] min-w-[260px] rounded-6 border border-line px-10 text-[12.5px] text-ink outline-none bg-white">
            {matters.length === 0 && <option value="">No matters</option>}
            {matters.map((m) => <option key={m.id} value={m.id}>{m.name}{m.client ? ` — ${m.client}` : ""}</option>)}
          </select>
        </label>
        <div className="flex items-center border border-line rounded-6 bg-fill p-[2px] mt-[19px]">
          {(["timeline", "connections"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)} className={`h-[26px] px-12 rounded-5 text-[11.5px] font-medium transition-colors ${view === v ? "bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)]" : "text-meta bg-transparent"}`}>
              {v === "timeline" ? "Timeline" : "Connections"}
            </button>
          ))}
        </div>
      </div>

      {summary && summary.total > 0 && (
        <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-8">
          {[
            { value: summary.total, label: "Extracted facts" },
            { value: summary.dated, label: "Chronology dates" },
            { value: summary.conflicts, label: "Active conflicts", danger: summary.conflicts > 0 },
            { value: summary.entities.length, label: "Linked entities" },
          ].map((s) => (
            <div key={s.label} className="border border-line rounded-10 bg-white p-12">
              <div className={`text-[16px] font-semibold ${s.danger ? "text-red" : "text-ink"}`}>{s.value}</div>
              <div className="text-[11px] text-meta">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {facts.length > 0 && (
        <div className="mt-20 flex flex-wrap items-center gap-8">
          <input value={textQuery} onChange={(e) => setTextQuery(e.target.value)} placeholder="Search facts…" className="h-[30px] w-[220px] rounded-6 border border-line px-10 text-[12px] text-ink outline-none focus:border-input-focus-border" />
          <input value={dateQuery} onChange={(e) => setDateQuery(e.target.value)} placeholder="Filter by date…" className="h-[30px] w-[160px] rounded-6 border border-line px-10 text-[12px] text-ink outline-none focus:border-input-focus-border" />
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => setTypeFilter("all")} className={`h-[26px] px-10 rounded-6 text-[11.5px] border ${typeFilter === "all" ? "bg-ink text-white border-ink" : "bg-white text-ink2 border-line hover:bg-card"}`}>All types</button>
            {FACT_TYPES.map((t) => (
              <button key={t} type="button" onClick={() => setTypeFilter(t)} className={`h-[26px] px-10 rounded-6 text-[11.5px] border capitalize ${typeFilter === t ? "bg-ink text-white border-ink" : "bg-white text-ink2 border-line hover:bg-card"}`}>{t}</button>
            ))}
          </div>
          <button type="button" onClick={() => setConflictsOnly(!conflictsOnly)} className={`h-[26px] px-10 rounded-6 text-[11.5px] border ${conflictsOnly ? "bg-chip-pdf text-red border-line" : "bg-white text-ink2 border-line hover:bg-card"}`}>
            Conflicts only
          </button>
        </div>
      )}

      {loading ? (
        <div className="mt-20 border border-line rounded-10 p-24 bg-white text-center text-[12.5px] text-meta">Loading facts…</div>
      ) : facts.length === 0 ? (
        <div className="mt-20 border border-line rounded-10 p-32 bg-white text-center">
          <p className="text-[14px] font-semibold text-ink m-0">No facts extracted yet</p>
          <p className="text-[12.5px] text-meta mt-6 mb-16">Extract facts to build a source-linked chronology and conflict graph for {selectedMatter?.name ?? "this matter"}.</p>
          <Button variant="dark" size="sm" onClick={() => void extract()} disabled={!matterId}>Extract facts</Button>
        </div>
      ) : view === "connections" ? (
        <div className="mt-20 grid grid-cols-1 md:grid-cols-2 gap-16">
          <section className="border border-line rounded-10 bg-white p-16">
            <h2 className="m-0 mb-12 text-[13px] font-semibold text-ink">Entities ({entityCounts.length})</h2>
            <p className="text-[12px] text-meta m-0 mb-12">Select an entity to see every fact connected to it.</p>
            <div className="flex flex-wrap gap-8">
              {entityCounts.map(([ent, count]) => (
                <button key={ent} type="button" onClick={() => setEntityFilter(entityFilter === ent ? null : ent)} className={`inline-flex items-center gap-6 px-10 py-6 rounded-6 border text-[11.5px] ${entityFilter === ent ? "bg-ink text-white border-ink" : "bg-card text-ink2 border-line hover:bg-fill"}`}>
                  <span>{ent}</span><span className={entityFilter === ent ? "text-white/70" : "text-faint"}>{count}</span>
                </button>
              ))}
            </div>
          </section>
          <section className="border border-line rounded-10 bg-white p-16">
            <h2 className="m-0 mb-12 text-[13px] font-semibold text-ink">Connected facts ({filtered.length})</h2>
            {entityFilter && <p className="text-[12px] text-meta m-0 mb-12">Filtered to <b className="text-ink">{entityFilter}</b> · <button type="button" onClick={() => setEntityFilter(null)} className="underline">clear</button></p>}
            <div className="flex flex-col gap-8 max-h-[480px] overflow-y-auto">
              {filtered.map((f) => (
                <div key={f.id} className="p-[10px_12px] rounded-8 border border-line bg-card text-[12px]">
                  <div className="flex items-center justify-between gap-8">
                    <span className="text-[11px] text-meta">{f.eventDate ?? "Undated"} · <span className="capitalize">{f.factType}</span></span>
                    <Link href={`/documents/${f.documentId}?page=${f.page}`} className="text-[11px] text-blue hover:underline shrink-0">{f.documentName} p.{f.page}</Link>
                  </div>
                  <p className="m-0 mt-4 text-[12px] text-ink leading-[1.4]">{f.summary}</p>
                </div>
              ))}
              {filtered.length === 0 && <p className="text-[12px] text-meta">No facts match this filter.</p>}
            </div>
          </section>
        </div>
      ) : (
        <div className="mt-20 relative pl-24">
          <div className="absolute left-[7px] top-0 bottom-0 w-[1px] bg-line" />
          {grouped.map(([date, items]) => (
            <section key={date} className="relative mb-20">
              <div className="absolute left-[-24px] top-[6px] w-[9px] h-[9px] rounded-full bg-ink border-2 border-white" />
              <div className="mb-10 flex items-center gap-8">
                <span className="px-8 py-2 rounded-6 bg-fill border border-line text-[11.5px] font-semibold text-ink">{date}</span>
                <span className="text-[11px] text-meta">{items.length} fact{items.length === 1 ? "" : "s"}</span>
              </div>
              <div className="flex flex-col gap-8">
                {items.map((f) => {
                  const isOpen = expanded === f.id;
                  return (
                    <article key={f.id} className="border border-line rounded-10 bg-white p-14">
                      <div className="flex items-center justify-between gap-8 flex-wrap">
                        <div className="flex items-center gap-8">
                          <span className="px-6 py-2 rounded-full bg-card border border-line text-[10.5px] uppercase text-meta font-medium capitalize">{f.factType}</span>
                          {f.conflictStatus === "conflict" && <span className="px-6 py-2 rounded-full bg-chip-pdf text-red text-[10.5px] font-semibold">Conflict</span>}
                          {f.conflictStatus === "resolved" && <span className="px-6 py-2 rounded-full bg-chip-green text-green text-[10.5px] font-semibold">Resolved</span>}
                          {f.issues.map((iss) => <span key={iss} className="px-6 py-1 rounded-4 bg-chip-doc text-blue text-[10.5px] font-medium">{iss}</span>)}
                        </div>
                        <Link href={`/documents/${f.documentId}?page=${f.page}`} className="text-[11.5px] text-ink2 hover:underline">{f.documentName} · p. {f.page}</Link>
                      </div>
                      <p className="text-[12.5px] text-ink leading-[1.45] m-0 mt-8">{f.summary}</p>
                      {f.conflictStatus === "conflict" && f.conflictNote && (
                        <div className="mt-8 p-8 rounded-8 border border-line bg-chip-pdf flex items-center justify-between gap-10">
                          <span className="text-[11.5px] text-red">{f.conflictNote}</span>
                          <button type="button" onClick={() => void resolveConflict(f.id)} className="h-[24px] px-8 rounded-6 border border-line bg-white text-[11px] text-ink hover:bg-card shrink-0">Mark resolved</button>
                        </div>
                      )}
                      {(f.entities.length > 0 || f.sourceExcerpt) && (
                        <>
                          <button type="button" onClick={() => setExpanded(isOpen ? null : f.id)} className="mt-8 text-[11px] text-meta hover:text-ink underline">
                            {isOpen ? "Hide detail" : "Show entities & source excerpt"}
                          </button>
                          {isOpen && (
                            <div className="mt-8 flex flex-col gap-8 p-10 rounded-8 border border-line bg-card">
                              {f.entities.length > 0 && (
                                <div className="flex flex-wrap gap-6">
                                  {f.entities.map((e) => <button key={e} type="button" onClick={() => setEntityFilter(e)} className="px-6 py-1 rounded-4 bg-fill border border-line text-[10.5px] text-ink2 hover:text-ink">{e}</button>)}
                                </div>
                              )}
                              {f.sourceExcerpt && <blockquote className="m-0 text-[11.5px] text-meta leading-[1.5] italic">“{f.sourceExcerpt}”</blockquote>}
                            </div>
                          )}
                        </>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
