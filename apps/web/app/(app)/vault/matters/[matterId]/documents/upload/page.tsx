"use client";

import * as React from "react";

type Doc = { id: string; name: string; mime: string; size: number; status: string; createdAt: string };

export default function DocumentUploadPage({ params }: { params: Promise<{ matterId: string }> }) {
  const resolved = React.use(params);
  const matterId = resolved.matterId;
  const [docs, setDocs] = React.useState<Doc[]>([]);
  const [uploading, setUploading] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(() => {
    fetch(`/api/documents?matterId=${matterId}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setDocs(d.documents ?? []))
      .catch(() => {});
  }, [matterId]);

  React.useEffect(() => { load(); }, [load]);

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setMessage(null);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.append("file", file);
        body.append("matterId", matterId);
        const res = await fetch(`/api/documents`, {
          method: "POST",
          credentials: "include",
          body,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message ?? `Upload failed for ${file.name}`);
      }
      setMessage("Upload queued for processing.");
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Add documents
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Upload documents to this matter. PDF, DOCX, XLSX and text files are supported.
          </p>
        </div>
      </div>

      <div className="mt-34">
        <div
          className="border-2 border-dashed rounded-10 p-32 text-center cursor-pointer border-[#E3E2DF] bg-[#FAFAF9] text-meta hover:bg-[#FCFCFB] hover:border-[#E2E1DE]"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
        >
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-8 text-meta">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <p className="text-[13.5px] text-ink font-medium mb-2">{uploading ? "Uploading…" : "Drag files here or click to browse"}</p>
          <p className="text-[11.5px] text-faint">PDF · DOCX · XLSX · TXT · Up to 50 MB each</p>
          <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
        </div>
        {message && <p className="mt-12 text-[12.5px] text-green">{message}</p>}
        {error && <p className="mt-12 text-[12.5px] text-red">{error}</p>}
      </div>

      <div className="mt-24 border border-line rounded-10 overflow-hidden">
        <div className="thead grid grid-cols-[3fr_1fr_1fr_1fr] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
          <span>Document</span><span>Type</span><span>Size</span><span>Status</span>
        </div>
        {docs.length === 0 && <p className="px-16 py-12 text-[12.5px] text-meta">No documents in this matter yet.</p>}
        {docs.map((doc) => (
          <div key={doc.id} className="drow grid grid-cols-[3fr_1fr_1fr_1fr] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2">
            <span className="dname text-ink truncate">{doc.name}</span>
            <span className="dt text-meta text-[12px]">{doc.mime}</span>
            <span className="ds text-meta text-[12px]">{Math.round(doc.size / 1024)} KB</span>
            <span className="st text-[11px] font-medium text-[#4E7D68]">{doc.status}</span>
          </div>
        ))}
      </div>
    </main>
  );
}
