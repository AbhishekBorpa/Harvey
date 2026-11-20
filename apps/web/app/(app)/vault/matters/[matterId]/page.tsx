"use client";

import * as React from "react";
import Link from "next/link";

type Matter = { id: string; name: string; client: string; number: string; status: string };
type Doc = { id: string; name: string; mime: string; size: number; status: string; createdAt: string };

export default function MatterDetailPage({ params }: { params: Promise<{ matterId: string }> }) {
  const resolved = React.use(params);
  const matterId = resolved.matterId;
  const [matter, setMatter] = React.useState<Matter | null>(null);
  const [docs, setDocs] = React.useState<Doc[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    Promise.all([
      fetch(`/api/matters/${matterId}`, { credentials: "include" }).then((r) => r.json()),
      fetch(`/api/documents?matterId=${matterId}`, { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([m, d]) => {
        if (m.error) throw new Error(m.error.message);
        setMatter(m);
        setDocs(d.documents ?? []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [matterId]);

  if (loading) return <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[22px_40px_40px_32px]"><p className="text-[13.5px] text-meta">Loading matter…</p></main>;
  if (error || !matter) return <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[22px_40px_40px_32px]"><p className="text-[13.5px] text-red">{error ?? "Matter not found"}</p></main>;

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[22px_40px_40px_32px]">
      <div className="crumb flex items-center gap-7 text-[12.5px] text-faint mb-4">
        <Link href="/vault"><span>Vault</span></Link>
        <span>/</span>
        <b className="text-ink font-medium">{matter.name}</b>
      </div>

      <div className="hd flex gap-14 items-flex-start mt-6">
        <div>
          <h1 className="m-0 text-[22px] font-semibold tracking-[-0.018em] text-ink">{matter.name}</h1>
          <p className="mt-6 text-[13px] text-meta">Client · {matter.client} · {matter.number}</p>
          <div className="mt-4 text-[12px] text-faint">Status: {matter.status} · {docs.length} documents</div>
        </div>
      </div>

      <div className="border border-line rounded-10 overflow-hidden mt-24">
        <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Documents <span className="text-[11px] text-faint font-normal ml-2">{docs.length}</span></h2>
        {docs.length === 0 ? (
          <p className="px-16 py-6 text-[12.5px] text-meta">No documents yet.</p>
        ) : (
          <table className="w-full border-collapse">
            <thead className="bg-card">
              <tr>{["Name", "Type", "Size", "Status", "Added"].map((h) => <th key={h} className="text-left text-[10.5px] font-medium tracking-[0.03em] uppercase text-faint px-16 py-[9px] border-b border-line">{h}</th>)}</tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id} className="hover:bg-[#FCFCFB]">
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px]"><b className="text-ink font-medium">{d.name}</b></td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{d.mime}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 tabular-nums">{Math.round(d.size / 1024)} KB</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{d.status}</td>
                  <td className="px-16 py-[10px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">{new Date(d.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}