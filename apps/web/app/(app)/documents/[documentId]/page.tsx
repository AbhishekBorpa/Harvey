"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type Doc = { id: string; name: string; mime: string; size: number; status: string; createdAt: string; matterId: string; currentVersion: number };
type Ver = { id: string; version: number; pageCount: number | null; createdAt: string; extractedText: string | null };

function getPageText(text: string, requestedPage: number): string | null {
  const marker = /(?:^|\n)-- Page (\d+) --\r?\n/g;
  const matches = [...text.matchAll(marker)];
  if (matches.length === 0) return requestedPage === 1 ? text : null;
  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index]!;
    if (Number(match[1]) !== requestedPage) continue;
    const start = (match.index ?? 0) + match[0].length;
    const end = matches[index + 1]?.index ?? text.length;
    return text.slice(start, end).trim();
  }
  return null;
}

export default function DocumentDetailPage({ params }: { params: Promise<{ documentId: string }> }) {
  const resolved = React.use(params);
  const documentId = resolved.documentId;
  const searchParams = useSearchParams();
  const requestedPage = searchParams.get("page");
  const requestedVersion = searchParams.get("version");
  const [doc, setDoc] = React.useState<Doc | null>(null);
  const [versions, setVersions] = React.useState<Ver[]>([]);
  const [sourceText, setSourceText] = React.useState<string | null>(null);
  const [exportFormat, setExportFormat] = React.useState<"csv" | "json" | "txt">("txt");
  const [exportStatus, setExportStatus] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    Promise.all([
      fetch(`/api/documents/${documentId}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`/api/documents/${documentId}/versions`, { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([d, v]) => {
        if (d.error) throw new Error(d.error.message);
        setDoc(d.document);
        const documentVersions = v.versions ?? [];
        setVersions(documentVersions);
        if (requestedPage) {
          const versionNumber = requestedVersion ? Number(requestedVersion) : d.document.currentVersion;
          const sourceVersion = documentVersions.find((version: Ver) => version.version === versionNumber);
          const pageNumber = Number(requestedPage);
          setSourceText(sourceVersion?.extractedText && Number.isInteger(pageNumber)
            ? getPageText(sourceVersion.extractedText, pageNumber)
            : null);
        } else {
          setSourceText(null);
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [documentId, requestedPage, requestedVersion]);

  if (loading) return <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]"><p className="text-[13.5px] text-meta">Loading document…</p></main>;
  if (error || !doc) return <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]"><p className="text-[13.5px] text-red">{error ?? "Document not found"}</p></main>;

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="crumb flex items-center gap-7 text-[12.5px] text-faint mb-4">
        <Link href="/vault"><span>Vault</span></Link>
        <span>/</span>
        <b className="text-ink font-medium">{doc.name}</b>
      </div>
      <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">{doc.name}</h1>
      <p className="mt-8 text-[13.5px] text-meta">{doc.mime} · {Math.round(doc.size / 1024)} KB · status {doc.status}</p>
      {requestedPage ? (
        <section className="mt-16 border border-line rounded-10 overflow-hidden">
          <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">
            Source · version {requestedVersion ?? doc.currentVersion}, page {requestedPage}
          </h2>
          {sourceText === null
            ? <p className="px-16 py-12 text-[12.5px] text-meta">This page is not available in the selected version.</p>
            : <pre className="m-0 whitespace-pre-wrap px-16 py-12 text-[12.5px] leading-[1.5] text-ink">{sourceText}</pre>}
        </section>
      ) : null}
      <div className="mt-16 flex flex-wrap items-center gap-8">
        <label htmlFor="document-export-format" className="text-[12px] text-meta">Export format</label>
        <select
          id="document-export-format"
          value={exportFormat}
          onChange={(event) => {
            const value = event.target.value;
            if (value === "csv" || value === "json" || value === "txt") setExportFormat(value);
          }}
          className="h-[30px] rounded-8 border border-line bg-white px-8 text-[12px] text-ink"
        >
          <option value="txt">Text</option>
          <option value="csv">CSV</option>
          <option value="json">JSON</option>
        </select>
        <button
          onClick={async () => {
            try {
              const response = await fetch(`/api/documents/${documentId}/exports`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ format: exportFormat }),
              });
              const data = await response.json();
              setExportStatus(response.ok
                ? `Export requested for independent approval (${data.export.id}).`
                : data.error?.message ?? "Export request failed.");
            } catch (reason) {
              setExportStatus(reason instanceof Error ? reason.message : "Export request failed.");
            }
          }}
          className="h-[30px] rounded-6 border border-line bg-white px-10 text-[12px] font-medium text-ink hover:bg-fill"
        >
          Request export
        </button>
        {exportStatus && (
          <span role="status" className="text-[12px] text-meta">
            {exportStatus}{" "}<Link href="/tables" className="text-ink underline">Review exports</Link>
          </span>
        )}
      </div>

      <div className="border border-line rounded-10 overflow-hidden mt-24">
        <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Versions <span className="text-[11px] text-faint font-normal ml-2">{versions.length}</span></h2>
        {versions.length === 0 ? (
          <p className="px-16 py-6 text-[12.5px] text-meta">No versions.</p>
        ) : (
          <table className="w-full border-collapse">
            <thead className="bg-card">
              <tr>{["Version", "Pages", "Created"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr>
            </thead>
            <tbody>
              {versions.map((v) => (
                <tr key={v.id} className="hover:bg-[#FCFCFB]">
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] tabular-nums">{v.version}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 tabular-nums">{v.pageCount ?? "—"}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{new Date(v.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}