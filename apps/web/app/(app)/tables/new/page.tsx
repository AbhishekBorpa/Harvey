"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@harvey/ui";
import Link from "next/link";

type ColumnDef = {
  key?: string;
  name: string;
  type: string;
  prompt?: string;
  required: boolean;
};

const DEFAULT_COLUMNS: ColumnDef[] = [
  { name: "Agreement Parties", type: "Text", required: true },
  { name: "Force Majeure Clause", type: "Text", required: true },
  { name: "Concise Summary", type: "Text", required: true },
  { name: "Date of execution", type: "Date", required: true },
];

export default function TableNewPage() {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [goalPrompt, setGoalPrompt] = React.useState("");
  const [generatingCols, setGeneratingCols] = React.useState(false);
  const [columns, setColumns] = React.useState<ColumnDef[]>(DEFAULT_COLUMNS);
  const [matterId, setMatterId] = React.useState("");
  const [matters, setMatters] = React.useState<Array<{ id: string; name: string }>>([]);
  const [selectedDocuments, setSelectedDocuments] = React.useState<string[]>([]);
  const [documents, setDocuments] = React.useState<Array<{ id: string; name: string }>>([]);
  const [status, setStatus] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/matters", { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok) setMatters(data.matters ?? []);
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    if (!matterId) {
      setDocuments([]);
      setSelectedDocuments([]);
      return;
    }
    fetch(`/api/documents?matterId=${matterId}`, { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok) {
          setDocuments(data.documents ?? []);
          setSelectedDocuments((data.documents ?? []).map((document: { id: string }) => document.id));
        }
      })
      .catch(() => {});
  }, [matterId]);

  const generateColumnsFromGoal = async () => {
    if (!goalPrompt.trim()) return;
    setGeneratingCols(true);
    setStatus(null);
    try {
      const res = await fetch("/api/review-tables/suggest-columns", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ goal: goalPrompt.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not generate columns.");
      if (Array.isArray(data.columns) && data.columns.length > 0) {
        setColumns(data.columns as ColumnDef[]);
        if (!title.trim() && data.suggestedName) {
          setTitle(data.suggestedName as string);
        }
        setStatus(`Generated ${data.columns.length} columns from your review goal.`);
      }
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not generate columns.");
    } finally {
      setGeneratingCols(false);
    }
  };

  const addColumn = () => {
    setColumns((current) => [
      ...current,
      { name: "New Column", type: "Text", required: false },
    ]);
  };

  const updateColumn = (index: number, patch: Partial<ColumnDef>) => {
    setColumns((current) =>
      current.map((col, i) => (i === index ? { ...col, ...patch } : col)),
    );
  };

  const removeColumn = (index: number) => {
    setColumns((current) => current.filter((_, i) => i !== index));
  };

  const createTable = async () => {
    if (!title.trim()) {
      setStatus("Table title is required.");
      return;
    }
    const validColumns = columns
      .map((col) => ({ ...col, name: col.name.trim() }))
      .filter((col) => col.name.length > 0);
    if (validColumns.length === 0) {
      setStatus("Add at least one column.");
      return;
    }
    setStatus("Creating…");
    const response = await fetch("/api/review-tables", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        name: title.trim(),
        matterId: matterId || undefined,
        columns: validColumns,
        rows: selectedDocuments.map((documentId) => ({ documentId })),
      }),
    });
    const data = await response.json();
    if (response.ok && data.table?.id) {
      router.push(`/tables/${data.table.id}`);
      return;
    }
    setStatus(response.ok ? "Review table created" : data.error?.message ?? "Create failed");
  };
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            New review table
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Extract terms across a document set into a structured table.
          </p>
        </div>
        {status && <p className="mt-16 text-[12.5px] text-meta">{status}</p>}
        <div className="hacts ml-auto flex items-center gap-8">
          <Link href="/tables">
            <Button variant="ghost" size="md" className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border">
              Back to tables
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-34 max-w-[620px]">
        <div className="field mb-18 rounded-10 border border-line bg-card p-14">
          <label htmlFor="goal" className="block text-[12px] font-semibold text-ink mb-4">
            Agent-assisted setup (describe your review goal)
          </label>
          <div className="flex gap-8">
            <input
              id="goal"
              value={goalPrompt}
              onChange={(e) => setGoalPrompt(e.target.value)}
              placeholder="e.g. Check vendor MSAs for governing law, liability caps, termination notice, and auto-renewal"
              className="flex-1 h-[34px] px-11 border border-line rounded-8 bg-white font-sans text-[12.5px] outline-none"
            />
            <Button
              variant="ghost"
              size="md"
              onClick={() => void generateColumnsFromGoal()}
              disabled={generatingCols || !goalPrompt.trim()}
              className="h-[34px] px-12 border border-line bg-white text-[12px] font-medium shrink-0"
            >
              {generatingCols ? "Generating…" : "Generate columns"}
            </Button>
          </div>
        </div>

        <div className="field mb-18">
          <label htmlFor="title" className="block text-[12px] font-medium text-ink2 mb-6">Table title</label>
          <input
            id="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="w-full h-[34px] px-11 border border-line rounded-8 bg-white font-sans text-[13px] outline-none"
            placeholder="e.g. Credit agreements — key terms"
          />
        </div>

        <div className="field mb-18">
          <label htmlFor="matter" className="block text-[12px] font-medium text-ink2 mb-6">Matter</label>
          <select id="matter" value={matterId} onChange={(event) => setMatterId(event.target.value)} className="w-full h-[34px] px-11 border border-line rounded-8 bg-white font-sans text-[13px] outline-none appearance-none">
            <option value="">Select a matter</option>
            {matters.map((matter) => <option key={matter.id} value={matter.id}>{matter.name}</option>)}
          </select>
        </div>

        <div className="field mb-18">
          <label htmlFor="documents" className="block text-[12px] font-medium text-ink2 mb-6">Documents</label>
          <div className="border border-line rounded-8 bg-white p-10 min-h-[120px]">
            <p className="text-[11.5px] text-meta">Select the documents to include in this review table.</p>
            <div className="mt-6 flex flex-wrap gap-4">
              {documents.map((doc) => (
                <span key={doc.id} className="flex items-center gap-6 h-[30px] px-10 rounded-8 border border-line bg-white font-sans text-[12.5px] whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={selectedDocuments.includes(doc.id)}
                    onChange={(event) => setSelectedDocuments((current) => event.target.checked ? [...current, doc.id] : current.filter((id) => id !== doc.id))}
                    className="w-[14px] h-[14px] border border-border-active rounded-4 text-ink focus:ring-0"
                  />
                  {doc.name}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="field mb-18">
          <div className="flex items-center justify-between mb-6">
            <label className="block text-[12px] font-medium text-ink2">Columns to extract</label>
            <button
              type="button"
              onClick={addColumn}
              className="text-[12px] font-medium text-ink hover:underline cursor-pointer"
            >
              + Add column
            </button>
          </div>
          <div className="space-y-6">
            {columns.map((col, idx) => (
              <div key={idx} className="flex items-center gap-8 border border-line rounded-8 bg-white px-10 py-6">
                <input
                  type="text"
                  aria-label={`Column ${idx + 1} name`}
                  value={col.name}
                  onChange={(e) => updateColumn(idx, { name: e.target.value })}
                  placeholder="Column name"
                  className="flex-1 min-w-0 h-[28px] px-8 border border-line rounded-6 bg-white font-sans text-[12.5px] text-ink outline-none"
                />
                <select
                  aria-label={`Column ${idx + 1} type`}
                  value={col.type}
                  onChange={(e) => updateColumn(idx, { type: e.target.value })}
                  className="h-[28px] px-8 border border-line rounded-6 bg-white font-sans text-[12px] text-ink2 outline-none"
                >
                  <option value="Text">Text</option>
                  <option value="Date">Date</option>
                  <option value="Number">Number</option>
                  <option value="Currency">Currency</option>
                  <option value="Boolean">Boolean</option>
                </select>
                <label className="flex items-center gap-4 text-[11.5px] text-meta cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={col.required}
                    onChange={(e) => updateColumn(idx, { required: e.target.checked })}
                    className="w-[13px] h-[13px] border border-border-active rounded-4 text-ink focus:ring-0"
                  />
                  <span className={col.required ? "text-green font-medium" : ""}>Required</span>
                </label>
                <button
                  type="button"
                  aria-label={`Remove column ${col.name || idx + 1}`}
                  onClick={() => removeColumn(idx)}
                  disabled={columns.length <= 1}
                  className="h-[24px] w-[24px] flex items-center justify-center rounded-4 text-meta hover:text-red hover:bg-chip-pdf disabled:opacity-30 cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between mt-24">
          <Link href="/tables">
            <Button variant="ghost" size="md" className="w-[120px]">
              Cancel
            </Button>
          </Link>
          <Button variant="dark" size="md" onClick={createTable} className="w-[120px]">
            Create table
          </Button>
        </div>
      </div>
    </main>
  );
}
