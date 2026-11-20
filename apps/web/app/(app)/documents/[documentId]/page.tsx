"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type Doc = { id: string; name: string; mime: string; size: number; status: string; createdAt: string; matterId: string };
type Ver = { id: string; version: number; pageCount: number | null; createdAt: string };

export default function DocumentDetailPage({ params }: { params: Promise<{ documentId: string }> }) {
  const resolved = React.use(params);
  const documentId = resolved.documentId;
  const searchParams = useSearchParams();
  const requestedPage = searchParams.get("page");
  const [doc, setDoc] = React.useState<Doc | null>(null);
  const [versions, setVersions] = React.useState<Ver[]>([]);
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
        setVersions(v.versions ?? []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [documentId]);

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
        <p className="mt-12 text-[12.5px] text-ink2">Citation target: page {requestedPage}</p>
      ) : null}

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