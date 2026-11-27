"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type ExtractedCell = {
  value: string | null;
  status: "supported" | "not_found";
  citations: Array<{ documentId: string; version: number; page: number; quote: string }>;
  verificationStatus?: "unverified" | "verified" | "flagged";
  locked?: boolean;
};

function isExtractedCell(value: unknown): value is ExtractedCell {
  return typeof value === "object" && value !== null && "status" in value && "citations" in value;
}

const TABLE_TEMPLATES: Array<{ id: string; name: string; desc: string; columns: Array<{ name: string; type: string }> }> = [
  {
    id: "ma-diligence",
    name: "M&A Due Diligence",
    desc: "Parties, governing law, change of control, assignment, and liability cap.",
    columns: [
      { name: "Agreement Parties", type: "Text" },
      { name: "Governing Law", type: "Text" },
      { name: "Change of Control", type: "Text" },
      { name: "Liability Cap", type: "Text" },
      { name: "Termination Notice", type: "Text" },
    ],
  },
  {
    id: "nda-review",
    name: "NDA Review",
    desc: "Confidentiality term, mutual/one-way, carve-outs, and return/destruction.",
    columns: [
      { name: "Disclosing / Receiving Parties", type: "Text" },
      { name: "Term & Survival", type: "Text" },
      { name: "Permitted Disclosures", type: "Text" },
      { name: "Non-Solicitation", type: "Text" },
    ],
  },
  {
    id: "lease-abstraction",
    name: "Commercial Lease Abstraction",
    desc: "Premises, base rent, renewal options, and assignment/subletting.",
    columns: [
      { name: "Landlord & Tenant", type: "Text" },
      { name: "Premises & Term", type: "Text" },
      { name: "Base Rent & Escalation", type: "Text" },
      { name: "Renewal Options", type: "Text" },
    ],
  },
];

export default function ReviewTablePage({ params }: { params: Promise<{ tableId: string }> }) {
  const router = useRouter();
  const resolved = React.use(params);
  const tableId = resolved.tableId;
  const [title, setTitle] = React.useState("Review table");
  const [tableVersion, setTableVersion] = React.useState(1);
  const [matterId, setMatterId] = React.useState<string | null>(null);
  const [tableRows, setTableRows] = React.useState<Array<Record<string, unknown>>>([]);
  const [tableColumns, setTableColumns] = React.useState<Array<{ name?: string }>>([]);
  const [changes, setChanges] = React.useState<Array<{ id: string; kind: string; createdAt: string }>>([]);
  const [changeCursor, setChangeCursor] = React.useState(0);
  const [streamReady, setStreamReady] = React.useState(false);
  const [collaborationStatus, setCollaborationStatus] = React.useState<string | null>(null);
  const [extractionStatus, setExtractionStatus] = React.useState<string | null>(null);
  const [activeExtractionId, setActiveExtractionId] = React.useState<string | null>(null);
  const [exportStatus, setExportStatus] = React.useState<string | null>(null);
  const [pageError, setPageError] = React.useState<string | null>(null);
  const [documentPickerOpen, setDocumentPickerOpen] = React.useState(false);
  const [availableDocuments, setAvailableDocuments] = React.useState<Array<{ id: string; name: string; status: string }>>([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = React.useState<string[]>([]);
  const [pickerError, setPickerError] = React.useState<string | null>(null);
  const [templatesOpen, setTemplatesOpen] = React.useState(false);
  const [continuingInAssistant, setContinuingInAssistant] = React.useState(false);
  const [selectedCells, setSelectedCells] = React.useState<string[]>([]);
  const [bulkUpdating, setBulkUpdating] = React.useState(false);

  const loadTable = React.useCallback(async () => {
    const response = await fetch(`/api/review-tables/${tableId}`, { credentials: "include", cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message ?? "Could not load review table");
    setTitle(data.table?.name ?? "Review table");
    setTableVersion(data.table?.version ?? 1);
    setMatterId(data.table?.matterId ?? null);
    setTableColumns(Array.isArray(data.table?.columns) ? data.table.columns : []);
    setTableRows(Array.isArray(data.table?.rows) ? data.table.rows : []);
    const latest = data.latestExtraction;
    if (latest?.status === "queued" || latest?.status === "running") {
      setActiveExtractionId(latest.id);
      setExtractionStatus(`Extracting ${latest.processedDocuments} of ${latest.totalDocuments} documents…`);
    } else if (latest?.status === "completed") {
      setExtractionStatus(`Last extraction completed for ${latest.totalDocuments} documents.`);
    } else if (latest?.status === "failed") {
      setExtractionStatus("Last extraction failed. Check the selected files and try again.");
    }
  }, [tableId]);

  const loadChanges = React.useCallback(async () => {
    const response = await fetch(`/api/review-tables/${tableId}/changes`, { credentials: "include", cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message ?? "Could not load table history");
    setChanges(data.changes ?? []);
    return typeof data.cursor === "number" ? data.cursor : 0;
  }, [tableId]);

  React.useEffect(() => {
    Promise.all([loadTable(), loadChanges()])
      .then(([, cursor]) => {
        setChangeCursor(cursor);
        setStreamReady(true);
      })
      .catch((reason) => {
        setPageError(reason instanceof Error ? reason.message : "Could not load review table");
      });
  }, [loadChanges, loadTable]);

  React.useEffect(() => {
    if (!streamReady) return;
    const source = new EventSource(`/api/review-tables/${tableId}/stream?after=${changeCursor}`);
    source.addEventListener("ready", () => setCollaborationStatus("Live updates connected"));
    source.addEventListener("change", () => {
      void Promise.all([loadTable(), loadChanges()]).catch((reason) => {
        setPageError(reason instanceof Error ? reason.message : "Could not refresh table changes");
      });
    });
    source.addEventListener("access_revoked", () => {
      source.close();
      setCollaborationStatus(null);
      setPageError("You no longer have access to this review table.");
    });
    source.addEventListener("stream_error", () => {
      source.close();
      setCollaborationStatus("Live updates unavailable");
    });
    source.onerror = () => setCollaborationStatus("Reconnecting live updates…");
    return () => source.close();
  }, [changeCursor, loadChanges, loadTable, streamReady, tableId]);

  React.useEffect(() => {
    if (!activeExtractionId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const response = await fetch(`/api/review-tables/${tableId}/extractions/${activeExtractionId}`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error?.message ?? "Could not read extraction status");
        if (cancelled) return;
        const extraction = data.extraction;
        if (extraction.status === "completed") {
          setExtractionStatus(`Extraction completed for ${extraction.totalDocuments} documents.`);
          setActiveExtractionId(null);
          await Promise.all([loadTable(), loadChanges()]);
          return;
        }
        if (extraction.status === "failed") {
          setExtractionStatus("Extraction failed. Check that the selected documents contain readable text, then try again.");
          setActiveExtractionId(null);
          await loadChanges();
          return;
        }
        setExtractionStatus(`Extracting ${extraction.processedDocuments} of ${extraction.totalDocuments} documents…`);
      } catch (reason) {
        if (cancelled) return;
        setExtractionStatus(reason instanceof Error ? reason.message : "Extraction status unavailable");
      }
      if (!cancelled) timer = setTimeout(() => void poll(), 1200);
    };
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeExtractionId, loadChanges, loadTable, tableId]);

  const openDocumentPicker = async () => {
    setPickerError(null);
    if (!matterId) {
      setPickerError("Assign this table to a matter before adding documents.");
      return;
    }
    try {
      const response = await fetch(`/api/documents?matterId=${encodeURIComponent(matterId)}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Could not load matter documents");
      setAvailableDocuments(data.documents ?? []);
      setSelectedDocumentIds(tableRows.flatMap((row) =>
        typeof row["documentId"] === "string" ? [row["documentId"]] : [],
      ));
      setDocumentPickerOpen(true);
    } catch (reason) {
      setPickerError(reason instanceof Error ? reason.message : "Could not load matter documents");
    }
  };

  const saveSelectedDocuments = async () => {
    try {
      const existing = new Map(tableRows.flatMap((row) =>
        typeof row["documentId"] === "string" ? [[row["documentId"], row] as const] : [],
      ));
      const rows = availableDocuments
        .filter((document) => selectedDocumentIds.includes(document.id) && document.status === "ready")
        .map((document) => ({
          ...(existing.get(document.id) ?? {}),
          documentId: document.id,
          documentName: document.name,
        }));
      const response = await fetch(`/api/review-tables/${tableId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", "If-Match": `"${tableVersion}"` },
        body: JSON.stringify({ rows }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) {
          await Promise.all([loadTable(), loadChanges()]);
          throw new Error("Another collaborator updated this table. The latest version is loaded; reapply your selection.");
        }
        throw new Error(data.error?.message ?? "Could not update selected files");
      }
      setTableVersion(data.table.version);
      setTableRows(data.table.rows ?? []);
      setDocumentPickerOpen(false);
    } catch (reason) {
      setPickerError(reason instanceof Error ? reason.message : "Could not update selected files");
    }
  };

  const syncFromVault = async () => {
    try {
      setExtractionStatus("Checking Vault for new or updated documents…");
      const response = await fetch(`/api/review-tables/${tableId}/sync`, {
        method: "POST",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Vault sync failed");
      if (data.synced && data.extraction?.id) {
        setActiveExtractionId(data.extraction.id);
        setExtractionStatus(`Syncing ${data.queued} new or updated document(s)…`);
      } else {
        setExtractionStatus(data.message ?? "Table is already up to date with Vault.");
      }
    } catch (reason) {
      setExtractionStatus(reason instanceof Error ? reason.message : "Vault sync failed.");
    }
  };

  const updateCellReview = async (
    documentId: string,
    column: string,
    patch: { verificationStatus?: "unverified" | "verified" | "flagged"; locked?: boolean },
  ) => {
    try {
      const response = await fetch(`/api/review-tables/${tableId}/cells`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, column, ...patch }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Could not update cell");
      if (data.table) {
        setTableVersion(data.table.version);
        setTableRows(data.table.rows ?? []);
      }
    } catch (reason) {
      setPageError(reason instanceof Error ? reason.message : "Could not update cell");
    }
  };

  const toggleCellSelection = (documentId: string, column: string) => {
    const key = `${documentId}::${column}`;
    setSelectedCells((prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]);
  };

  const applyBulkAction = async (patch: { verificationStatus?: "unverified" | "verified" | "flagged"; locked?: boolean }) => {
    if (selectedCells.length === 0 || bulkUpdating) return;
    setBulkUpdating(true);
    setPageError(null);
    try {
      const cells = selectedCells.map((key) => {
        const separator = key.indexOf("::");
        return { documentId: key.slice(0, separator), column: key.slice(separator + 2) };
      });
      const response = await fetch(`/api/review-tables/${tableId}/cells/bulk`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cells, ...patch }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Could not update cells");
      if (data.table) {
        setTableVersion(data.table.version);
        setTableRows(data.table.rows ?? []);
      }
      setSelectedCells([]);
      setPageError(data.applied === 0 ? "No cells changed (selected cells may be locked)." : null);
    } catch (reason) {
      setPageError(reason instanceof Error ? reason.message : "Could not update cells");
    } finally {
      setBulkUpdating(false);
    }
  };

  const applyTemplate = async (columns: Array<{ name: string; type: string }>) => {
    try {
      const response = await fetch(`/api/review-tables/${tableId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", "If-Match": `"${tableVersion}"` },
        body: JSON.stringify({ columns }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Could not apply template");
      setTableColumns(data.table?.columns ?? columns);
      setTableVersion(data.table?.version ?? tableVersion + 1);
      setTemplatesOpen(false);
      setExtractionStatus(`Applied template (${columns.length} columns). Run Extract table to populate.`);
    } catch (reason) {
      setPageError(reason instanceof Error ? reason.message : "Could not apply template");
    }
  };

  const continueInAssistant = async () => {
    if (continuingInAssistant) return;
    setContinuingInAssistant(true);
    try {
      const threadRes = await fetch("/api/threads", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          title: `Analysis: ${title}`,
          matter_id: matterId ?? undefined,
        }),
      });
      const threadData = await threadRes.json();
      if (!threadRes.ok || !threadData.thread?.id) {
        throw new Error(threadData.error?.message ?? "Could not start Assistant thread");
      }
      const newThreadId = threadData.thread.id as string;
      const verifiedCount = tableRows.reduce((acc, r) => {
        return acc + Object.values(r).filter((v) => isExtractedCell(v) && v.verificationStatus === "verified").length;
      }, 0);
      const docIds = tableRows
        .map((r) => (typeof r["documentId"] === "string" ? r["documentId"] : null))
        .filter((x): x is string => Boolean(x));

      await fetch(`/api/threads/${newThreadId}/messages`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          content: `Analyze the review table "${title}" (${tableRows.length} documents, ${verifiedCount} verified cells) and summarize key risks, outliers, and missing provisions with page citations.`,
          document_ids: docIds,
        }),
      });
      router.push(`/threads/${newThreadId}`);
    } catch (reason) {
      setPageError(reason instanceof Error ? reason.message : "Could not continue in Assistant");
      setContinuingInAssistant(false);
    }
  };
  return (
    <div className="connector-rail sheet fixed inset-0 z-50 flex flex-col overflow-hidden">
      <div className="topbar flex-shrink-0 h-[50px] flex items-center gap-10 px-20">
        <span className="title text-[12.5px] font-serif font-normal text-ink2">{title}</span>
        <button
          onClick={async () => {
            const nextTitle = window.prompt("Rename review table", title);
            if (!nextTitle?.trim()) return;
            try {
              const response = await fetch(`/api/review-tables/${tableId}`, {
                method: "PATCH",
                credentials: "include",
                headers: { "Content-Type": "application/json", "If-Match": `"${tableVersion}"` },
                body: JSON.stringify({ name: nextTitle.trim() }),
              });
              const data = await response.json();
              if (!response.ok) {
                if (response.status === 409) {
                  await Promise.all([loadTable(), loadChanges()]);
                  throw new Error("Another collaborator updated this table. The latest version is loaded; retry the rename.");
                }
                throw new Error(data.error?.message ?? "Could not rename review table");
              }
              setTitle(data.table.name);
              setTableVersion(data.table.version);
            } catch (reason) {
              setPageError(reason instanceof Error ? reason.message : "Could not rename review table");
            }
          }}
          className="icon-btn w-[22px] h-[22px] rounded-6 flex items-center justify-center text-rail-icon hover:bg-rail-hover-bg hover:text-rail-hover-text"
          aria-label="Rename"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17z" /></svg>
        </button>
        <span className="spacer flex-1" />
        <button className="pillbtn flex items-center gap-6 h-[24px] px-9 bg-tile rounded-6 font-sans text-[11.5px] font-medium tracking-[-0.006em] text-ink2 whitespace-nowrap hover:bg-hover-tb" aria-label="Settings">Settings</button>
        <button className="pillbtn flex items-center gap-6 h-[24px] px-9 bg-tile rounded-6 font-sans text-[11.5px] font-medium tracking-[-0.006em] text-ink2 whitespace-nowrap hover:bg-hover-tb" aria-label="Share">Share</button>
        <button
          onClick={async () => {
            try {
              const response = await fetch(`/api/review-tables/${tableId}/exports`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ format: "csv" }),
              });
              const data = await response.json();
              setExportStatus(response.ok
                ? `Export requested for independent approval (${data.export.id}).`
                : data.error?.message ?? "Export request failed.");
            } catch (reason) {
              setExportStatus(reason instanceof Error ? reason.message : "Export request failed.");
            }
          }}
          className="pillbtn export flex items-center gap-6 h-[24px] pr-8 bg-tile rounded-6 font-sans text-[11.5px] font-medium tracking-[-0.006em] text-ink2 whitespace-nowrap hover:bg-hover-tb"
          aria-label="Export"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.6v10.2" /><path d="M8.2 7.4 12 3.6l3.8 3.8" /><path d="M4.4 15.4v3.2a1.8 1.8 0 0 0 1.8 1.8h11.6a1.8 1.8 0 0 0 1.8-1.8v-3.2" /></svg>Export<svg className="chev w-[10px] h-[10px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9.5 12 15.5 18 9.5" /></svg>
        </button>
        <button className="icon-btn w-[10.5px] h-[10.5px] rounded-6 flex items-center justify-center text-rail-icon hover:bg-rail-hover-bg hover:text-rail-hover-text" aria-label="More">
          <svg width="10.5" height="10.5" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18.5" cy="12" r="1.6" /></svg>
        </button>
        <button className="icon-btn w-[10.5px] h-[10.5px] rounded-6 flex items-center justify-center text-rail-icon hover:bg-rail-hover-bg hover:text-rail-hover-text" aria-label="Close">
          <svg width="10.5" height="10.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>

      <div className="toolbar flex-shrink-0 h-[50px] flex items-center gap-0 px-6 text-[12px] text-ink2">
        <button
          disabled={activeExtractionId !== null}
          onClick={async () => {
            try {
              setExtractionStatus("Validating selected documents…");
              const response = await fetch(`/api/review-tables/${tableId}/extract`, {
                method: "POST",
                credentials: "include",
                headers: { "Idempotency-Key": crypto.randomUUID() },
              });
              const data = await response.json();
              if (!response.ok) throw new Error(data.error?.message ?? "Extraction request failed");
              setActiveExtractionId(data.extraction.id);
              setExtractionStatus(`Queued for ${data.extraction.totalDocuments} documents.`);
            } catch (reason) {
              setExtractionStatus(reason instanceof Error ? reason.message : "Extraction request failed.");
            }
          }}
          className="tool flex items-center gap-7 h-[26px] px-9 mr-15 rounded-6 bg-ink text-white whitespace-nowrap disabled:opacity-50"
        >
          {activeExtractionId ? "Extracting…" : "Extract table"}
        </button>
        {matterId && (
          <button
            disabled={activeExtractionId !== null}
            onClick={() => void syncFromVault()}
            className="tool flex items-center gap-6 h-[26px] px-9 mr-6 rounded-6 border border-line bg-white text-ink whitespace-nowrap hover:bg-hover-card disabled:opacity-50"
          >
            Sync from Vault
          </button>
        )}
        {["Ask Harvey", "Add files", "Templates"].map((label, i) =>
          label === "Add files" ? (
            <button key={label} onClick={() => void openDocumentPicker()} className="tool flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] hover:bg-hover-card">
              {label}
            </button>
          ) : label === "Templates" ? (
            <button key={label} onClick={() => setTemplatesOpen(true)} className="tool flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] hover:bg-hover-card">
              {label}
            </button>
          ) : (
            <button
              key={label}
              disabled={continuingInAssistant}
              onClick={() => void continueInAssistant()}
              className={`tool flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] hover:bg-hover-card disabled:opacity-50 ${i === 0 ? "first mr-15" : ""}`}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.4 11.4a8.4 8.4 0 1 0-3.1 6.5l3.1.8-.8-3.1" />
              </svg>{continuingInAssistant ? "Opening…" : "Continue in Assistant"}
            </button>
          ),
        )}
        <div className="right ml-auto flex items-center gap-2">
          <button className="tool active flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] bg-hover-card" aria-label="Group">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6.6h9M4 12h9M4 17.4h6M17.6 5.4v13.2M14.6 15.2 17.6 18.6 20.6 15.2" /></svg>
          </button>
          <button className="tool ghost flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] text-ink2" aria-label="Sort">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h10M4 12h7M4 17h4M18.4 5.4v13.2M15.4 15.2 18.4 18.6 21.4 15.2" /></svg>
          </button>
          <button className="tool ghost flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] text-ink2 mr-6" aria-label="Filter">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3.6 5.6h16.8l-6.6 7.8v5.4l-3.6 2v-7.4z" /></svg>
          </button>
          <button className="tool ghost disp flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] text-ink2 mr-6" aria-label="Display options">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2.6 12S6 5.8 12 5.8 21.4 12 21.4 12 18 18.2 12 18.2 2.6 12 2.6 12zM12 14.2a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4" /></svg>
          </button>
          <button className="tool ghost flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] text-ink2" aria-label="Toggle panel">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><rect x="3.6" y="4.6" width="16.8" height="14.8" rx="2.4" /><path d="M14.6 4.6v14.8" /></svg>
          </button>
        </div>
      </div>

      {selectedCells.length > 0 && (
        <div className="h-[36px] flex items-center gap-8 px-12 border-b border-line bg-fill text-[11.5px] text-ink2 shrink-0">
          <span className="font-medium text-ink">{selectedCells.length} cell{selectedCells.length === 1 ? "" : "s"} selected</span>
          <span className="w-[1px] h-[14px] bg-border-active" />
          <button
            type="button"
            disabled={bulkUpdating}
            onClick={() => void applyBulkAction({ verificationStatus: "verified" })}
            className="px-7 h-[22px] rounded-5 bg-green-pill-bg border border-green-pill-border text-green text-[10.5px] font-medium disabled:opacity-50"
          >
            Verify
          </button>
          <button
            type="button"
            disabled={bulkUpdating}
            onClick={() => void applyBulkAction({ verificationStatus: "flagged" })}
            className="px-7 h-[22px] rounded-5 bg-amber-pill-bg border border-amber-pill-border text-amber text-[10.5px] font-medium disabled:opacity-50"
          >
            Flag
          </button>
          <button
            type="button"
            disabled={bulkUpdating}
            onClick={() => void applyBulkAction({ verificationStatus: "unverified" })}
            className="px-7 h-[22px] rounded-5 bg-white border border-line text-meta text-[10.5px] font-medium hover:text-ink disabled:opacity-50"
          >
            Unverify
          </button>
          <button
            type="button"
            disabled={bulkUpdating}
            onClick={() => void applyBulkAction({ locked: true })}
            className="px-7 h-[22px] rounded-5 bg-fill border border-border-active text-ink text-[10.5px] font-medium disabled:opacity-50"
          >
            Lock
          </button>
          <button
            type="button"
            disabled={bulkUpdating}
            onClick={() => void applyBulkAction({ locked: false })}
            className="px-7 h-[22px] rounded-5 bg-white border border-line text-meta text-[10.5px] font-medium hover:text-ink disabled:opacity-50"
          >
            Unlock
          </button>
          <button
            type="button"
            onClick={() => setSelectedCells([])}
            className="ml-auto text-[10.5px] text-meta hover:text-ink underline"
          >
            Clear selection
          </button>
        </div>
      )}

      <div className="tablewrap flex-1 min-h-0 overflow-auto">
        {pageError && <div role="alert" className="h-[32px] flex items-center border-b border-line px-12 text-[11.5px] text-red">{pageError}</div>}
        {extractionStatus && (
          <div className="h-[32px] flex items-center border-b border-line px-12 text-[11.5px] text-meta">
            {extractionStatus}
          </div>
        )}
        {exportStatus && (
          <div role="status" className="h-[32px] flex items-center border-b border-line px-12 text-[11.5px] text-meta">
            {exportStatus.startsWith("Export requested") ? (
              <>{exportStatus}{" "}<Link href="/tables" className="text-ink underline">Review exports</Link>.</>
            ) : exportStatus}
          </div>
        )}
        {changes.length > 0 && (
          <div className="h-[32px] flex items-center border-b border-line px-12 text-[11.5px] text-meta">
            {changes.length} persisted change{changes.length === 1 ? "" : "s"}
            {collaborationStatus && <span className="ml-auto">{collaborationStatus}</span>}
          </div>
        )}
        {changes.length === 0 && collaborationStatus && (
          <div className="h-[32px] flex items-center border-b border-line px-12 text-[11.5px] text-meta">
            {collaborationStatus}
          </div>
        )}
        <table className="w-full border-collapse border-spacing-0 min-w-[1306px]">
          <colgroup><col style={{ width: 41 }} /><col style={{ width: 267 }} /><col style={{ width: 250 }} /><col style={{ width: 205 }} /><col style={{ width: 249 }} /><col style={{ width: 294 }} /></colgroup>
          <thead>
            <tr>
              <th className="numcell w-[41px] sticky top-0 z-2 bg-white h-[42px] px-16 text-left text-[10.5px] font-normal text-head vertical-align-middle whitespace-nowrap border-t border-line border-b border-line"><span className="chk w-[13px] h-[13px] border border-border-active rounded-4 inline-block vertical-align-middle" /></th>
              {["File", ...(tableColumns.map((column) => column.name ?? "Column"))].map((col) => (
                <th key={col} className="sticky top-0 z-2 bg-white h-[42px] px-16 text-left text-[10.5px] font-normal text-head vertical-align-middle whitespace-nowrap border-t border-line border-b border-line border-l-line">
                  <div className="cellhead flex items-center gap-7">
                    {col === "File" ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M13.4 3.6H6.4a1.8 1.8 0 0 0-1.8 1.8v13.2a1.8 1.8 0 0 0 1.8 1.8h11.2a1.8 1.8 0 0 0 1.8-1.8V9.4z"/><path d="M13.4 3.6v5.8h5.8"/></svg>
                    ) : col === "Agreement Parties" ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg>
                    ) : col === "Force Majeure Cla..." || col === "Force Majeure Clause" ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="8.6" cy="8.6" r="1.8"/><circle cx="15.4" cy="8.6" r="1.8"/><circle cx="8.6" cy="15.4" r="1.8"/><circle cx="15.4" cy="15.4" r="1.8"/></svg>
                    ) : col === "Concise Summary" ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg>
                    ) : (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><rect x="3.6" y="5" width="16.8" height="15" rx="2"/><path d="M3.6 10h16.8M8 3v4M16 3v4"/></svg>
                    )}
                    <span className="lbl truncate">{col}</span>
                    <span className="acts ml-auto flex items-center gap-3 text-meta shrink-0">
                      <button aria-label="Filter" className="w-[15px] h-[15px] rounded-4 flex items-center justify-center hover:bg-hover-card hover:text-ink2"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3.6 6h16.8l-6.6 7.6v5.2l-3.6 2v-7.2z" /></svg></button>
                      <button aria-label="Sort" className="w-[15px] h-[15px] rounded-4 flex items-center justify-center hover:bg-hover-card hover:text-ink2"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4.5v15M4 16.5 7 19.5 10 16.5M17 19.5v-15M14 7.5 17 4.5 20 7.5" /></svg></button>
                      {col !== "Date of execution" && <button aria-label="More" className="w-[15px] h-[15px] rounded-4 flex items-center justify-center hover:bg-hover-card hover:text-ink2"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="18.5" cy="12" r="1.7" /></svg></button>}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableRows.length === 0 ? (
              <tr>
                <td className="h-[80px] border-b border-line px-16 text-[12px] text-meta" colSpan={Math.max(1, tableColumns.length + 1)}>
                  No review rows yet. Add documents or run extraction to populate this table.
                </td>
              </tr>
            ) : tableRows.map((row, i) => {
              const documentId = typeof row["documentId"] === "string" ? row["documentId"] : "";
              const documentName = typeof row["documentName"] === "string" ? row["documentName"] : documentId;
              return (
                <tr key={documentId || i} className="hover:bg-hover-ghost-bg">
                  <td className="num text-center text-muted text-[9.5px] p-0 h-[35.5px] px-11 border-b border-line">{i + 1}</td>
                  <td className="filecell h-[35.5px] px-[6px_8px] border-b border-line text-[10.5px] text-cell">
                    <span className="fcell flex items-center gap-7 min-w-0">
                      <span className="pdf w-[16px] h-[16px] shrink-0 rounded-4 bg-chip-pdf flex items-center justify-center">
                        <svg width="10.5" height="10.5" viewBox="0 0 24 24" fill="#B0303F"><path d="M12.1 2.8 18.9 21h-4.2l-1.3-3.9h-4.1L8 21H3.8L10.3 2.8zm-.1 5.6-1.3 4.6h2.6z" /></svg>
                      </span>
                      <span className="fname truncate whitespace-nowrap">{documentName}</span>
                    </span>
                  </td>
                  {tableColumns.map((column, columnIndex) => {
                    const key = column.name ?? `column_${columnIndex}`;
                    const value = row[key];
                    return (
                      <td key={key} className={`h-[35.5px] px-11 border-b border-line text-[10.5px] text-cell ${documentId && selectedCells.includes(`${documentId}::${key}`) ? "bg-fill" : ""}`}>
                        {isExtractedCell(value) ? (
                          <div className="flex items-center gap-6">
                            {documentId && (
                              <button
                                type="button"
                                title={selectedCells.includes(`${documentId}::${key}`) ? "Deselect cell" : "Select cell"}
                                aria-label={selectedCells.includes(`${documentId}::${key}`) ? `Deselect ${key}` : `Select ${key}`}
                                aria-pressed={selectedCells.includes(`${documentId}::${key}`)}
                                onClick={() => toggleCellSelection(documentId, key)}
                                className={`w-[13px] h-[13px] shrink-0 rounded-4 border flex items-center justify-center text-[9px] leading-none ${
                                  selectedCells.includes(`${documentId}::${key}`)
                                    ? "bg-ink border-ink text-white"
                                    : "bg-white border-border-active"
                                }`}
                              >
                                {selectedCells.includes(`${documentId}::${key}`) ? "✓" : ""}
                              </button>
                            )}
                            <span className="truncate">{value.value ?? "Not found in source"}</span>
                            {value.citations.map((citation, index) => (
                              <Link
                                key={`${citation.documentId}-${citation.version}-${citation.page}-${index}`}
                                href={`/documents/${citation.documentId}?version=${citation.version}&page=${citation.page}`}
                                title={citation.quote}
                                aria-label={`Source, version ${citation.version}, page ${citation.page}`}
                                className="shrink-0 text-[10.5px] text-ink underline"
                              >
                                p. {citation.page}
                              </Link>
                            ))}
                            {documentId && (
                              <span className="ml-auto flex items-center gap-4 shrink-0">
                                <button
                                  type="button"
                                  title={value.verificationStatus === "verified" ? "Verified (click to unverify)" : "Mark verified"}
                                  aria-label={`Verify ${key}`}
                                  onClick={() =>
                                    void updateCellReview(documentId, key, {
                                      verificationStatus: value.verificationStatus === "verified" ? "unverified" : "verified",
                                    })
                                  }
                                  className={`px-4 h-[18px] rounded-4 border text-[9.5px] font-medium ${
                                    value.verificationStatus === "verified"
                                      ? "bg-green-pill-bg border-green-pill-border text-green"
                                      : "bg-white border-line text-meta hover:text-ink"
                                  }`}
                                >
                                  {value.verificationStatus === "verified" ? "Verified" : "Verify"}
                                </button>
                                <button
                                  type="button"
                                  title={value.locked ? "Unlock cell" : "Lock cell"}
                                  aria-label={value.locked ? `Unlock ${key}` : `Lock ${key}`}
                                  onClick={() =>
                                    void updateCellReview(documentId, key, { locked: !value.locked })
                                  }
                                  className={`px-4 h-[18px] rounded-4 border text-[9.5px] font-medium ${
                                    value.locked
                                      ? "bg-fill border-ink text-ink"
                                      : "bg-white border-line text-meta hover:text-ink"
                                  }`}
                                >
                                  {value.locked ? "Locked" : "Lock"}
                                </button>
                              </span>
                            )}
                          </div>
                        ) : typeof value === "string" && (value === "Indeterminate" || value === "Disputed" || value === "Resolved") ? (
                          <span className={`badge inline-flex items-center h-[17px] px-6 rounded-5 font-[9.5px] font-medium tracking-[-0.004em] border border-[1px] ${value === "Indeterminate" ? "bg-white border-badge-indet-border text-badge-indet-text" : value === "Disputed" ? "bg-red-pill-bg border-red-pill-border text-badge-disputed-text" : "bg-green-pill-bg border-green-pill-border text-green"}`}>
                            {value}
                          </span>
                        ) : typeof value === "string" || typeof value === "number" ? String(value) : "—"}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {templatesOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/20 p-16">
          <section role="dialog" aria-modal="true" aria-labelledby="templates-picker-title" className="w-full max-w-[520px] rounded-10 border border-line bg-white overflow-hidden">
            <div className="flex items-center border-b border-line px-16 py-12">
              <h2 id="templates-picker-title" className="m-0 text-[13px] font-semibold text-ink">Review table templates</h2>
              <button onClick={() => setTemplatesOpen(false)} className="ml-auto rounded-6 border border-line px-8 py-4 text-[11.5px] text-ink2">Close</button>
            </div>
            <div className="p-12 space-y-8">
              {TABLE_TEMPLATES.map((tpl) => (
                <div key={tpl.id} className="flex items-center justify-between gap-12 rounded-8 border border-line p-12 hover:bg-card">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-ink">{tpl.name}</div>
                    <div className="text-[11.5px] text-meta mt-2">{tpl.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void applyTemplate(tpl.columns)}
                    className="h-28 px-10 rounded-6 bg-ink text-white text-[11.5px] font-medium shrink-0 hover:bg-hover-dark"
                  >
                    Apply
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {documentPickerOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/20 p-16">
          <section role="dialog" aria-modal="true" aria-labelledby="document-picker-title" className="w-full max-w-[520px] max-h-[80vh] overflow-hidden rounded-10 border border-line bg-white">
            <div className="flex items-center border-b border-line px-16 py-12">
              <h2 id="document-picker-title" className="m-0 text-[13px] font-semibold text-ink">Select matter documents</h2>
              <button onClick={() => setDocumentPickerOpen(false)} className="ml-auto rounded-6 border border-line px-8 py-4 text-[11.5px] text-ink2">Close</button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-12">
              {availableDocuments.length === 0 && <p className="text-[12px] text-meta">No documents are available in this matter.</p>}
              {availableDocuments.map((document) => {
                const checked = selectedDocumentIds.includes(document.id);
                const ready = document.status === "ready";
                return (
                  <label key={document.id} className="flex items-center gap-8 border-b border-line py-8 text-[12px] text-ink2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!ready && !checked}
                      onChange={(event) => setSelectedDocumentIds((current) =>
                        event.target.checked
                          ? [...current, document.id]
                          : current.filter((id) => id !== document.id),
                      )}
                    />
                    <span className="min-w-0 flex-1 truncate">{document.name}</span>
                    {!ready && <span className="text-[10.5px] text-meta">{document.status}</span>}
                  </label>
                );
              })}
              {pickerError && <p role="alert" className="mt-8 text-[11.5px] text-red">{pickerError}</p>}
            </div>
            <div className="flex justify-end gap-8 border-t border-line p-12">
              <button onClick={() => setDocumentPickerOpen(false)} className="h-[30px] rounded-6 border border-line bg-white px-10 text-[12px] text-ink2">Cancel</button>
              <button onClick={() => void saveSelectedDocuments()} className="h-[30px] rounded-6 bg-ink px-10 text-[12px] font-medium text-white">Add selected files</button>
            </div>
          </section>
        </div>
      )}

      <style>{`
        .sheet {
          position: fixed; left: 6px; right: 6px; top: 20px; bottom: 0;
          background: #fff; border: 1px solid var(--sheet-border); border-bottom: 0;
          border-radius: 12px 12px 0 0;
          box-shadow: 0 -1px 0 rgba(255,255,255,.6) inset, 0 12px 40px rgba(0,0,0,.45);
          display: flex; flex-direction: column; overflow: hidden;
        }
        .numcell { padding-left: 0; }
        ::-webkit-scrollbar { width: 10px; height: 10px }
        ::-webkit-scrollbar-thumb { background: var(--scrollbar-thumb); border-radius: 6px; border: 3px solid #fff }
        ::-webkit-scrollbar-track { background: transparent }
      `}</style>
    </div>
  );
}
