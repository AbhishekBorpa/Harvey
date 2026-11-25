"use client";

import * as React from "react";

interface MatterOption {
  id: string;
  name: string;
}

interface DocumentUploadProps {
  open: boolean;
  onClose: () => void;
  defaultMatterId?: string;
  matters?: MatterOption[];
  onSuccess?: () => void;
}

const uploadIcon = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const closeIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const fileIcon = (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
    <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
    <path d="M9.2 2.4v3.6h3.6" />
  </svg>
);

export function DocumentUpload({ open, onClose, defaultMatterId, matters = [], onSuccess }: DocumentUploadProps) {
  const [selectedMatterId, setSelectedMatterId] = React.useState(defaultMatterId ?? "");
  const [files, setFiles] = React.useState<File[]>([]);
  const [isDragging, setIsDragging] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (defaultMatterId) {
      setSelectedMatterId(defaultMatterId);
    } else if (matters.length > 0 && !selectedMatterId) {
      setSelectedMatterId(matters[0]?.id ?? "");
    }
  }, [defaultMatterId, matters, selectedMatterId]);

  if (!open) return null;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFiles = Array.from(e.dataTransfer.files);
      setFiles((prev) => [...prev, ...droppedFiles]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const chosen = Array.from(e.target.files);
      setFiles((prev) => [...prev, ...chosen]);
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0) {
      setError("Please select at least one document to upload.");
      return;
    }
    if (!selectedMatterId) {
      setError("Please select a target matter.");
      return;
    }

    setUploading(true);
    setError(null);
    setProgress(15);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append("file", file);
        formData.append("matterId", selectedMatterId);

        const res = await fetch("/api/documents", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error?.message ?? `Failed to upload ${file.name}`);
        }

        setProgress(Math.round(((i + 1) / files.length) * 100));
      }

      window.dispatchEvent(new Event("harvey:document-uploaded"));
      onSuccess?.();
      onClose();
      setFiles([]);
      setProgress(0);
    } catch (err: any) {
      setError(err.message ?? "An error occurred during upload.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Add documents"
    >
      <div className="bg-white rounded-12 border border-line w-[520px] max-w-[94vw] p-24 shadow-lg text-ink">
        <div className="flex items-center justify-between pb-14 border-b border-line mb-16">
          <div>
            <h2 className="text-[14px] font-semibold text-ink m-0">Add documents</h2>
            <p className="text-[12px] text-meta m-0 mt-2">Upload PDFs, agreements, or transcripts to your matter vault</p>
          </div>
          <button
            onClick={onClose}
            className="w-[28px] h-[28px] rounded-6 flex items-center justify-center text-meta hover:bg-fill hover:text-ink transition-colors"
            aria-label="Close"
          >
            {closeIcon}
          </button>
        </div>

        {error && (
          <div className="mb-14 p-10 bg-[#FDF1F2] border border-[#F5C2C7] rounded-6 text-[12px] text-[#B0303F]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-16">
          <div>
            <label className="block text-[12.5px] font-medium text-ink mb-6">Matter</label>
            <select
              value={selectedMatterId}
              onChange={(e) => setSelectedMatterId(e.target.value)}
              className="w-full h-34 px-10 bg-fill border border-line rounded-8 font-sans text-[12.5px] text-ink focus:outline-none focus:border-ink transition-colors"
            >
              {matters.length === 0 ? (
                <option value={defaultMatterId ?? ""} disabled>
                  No matters available
                </option>
              ) : (
                matters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-ink mb-6">Files</label>
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-1 border-dashed rounded-10 p-24 flex flex-col items-center justify-center gap-8 cursor-pointer transition-colors ${
                isDragging
                  ? "border-ink bg-[#F6F5F4]"
                  : "border-[#D9D8D5] hover:border-ink hover:bg-[#FAFAF9]"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.doc,.xlsx,.xls,.txt,.json"
                onChange={handleFileSelect}
                className="hidden"
              />
              <span className="text-meta">{uploadIcon}</span>
              <div className="text-center">
                <span className="text-[12.5px] font-medium text-ink">Choose files</span>
                <span className="text-[12.5px] text-meta"> or drag and drop here</span>
              </div>
              <span className="text-[11px] text-faint">PDF, DOCX, XLSX, TXT up to 50 MB each</span>
            </div>
          </div>

          {files.length > 0 && (
            <div className="space-y-6 max-h-[160px] overflow-y-auto pr-4">
              <span className="text-[11.5px] font-semibold text-meta uppercase tracking-wider">
                {files.length} {files.length === 1 ? "file" : "files"} selected
              </span>
              {files.map((f, i) => (
                <div
                  key={`${f.name}-${i}`}
                  className="flex items-center justify-between p-[6px_10px] bg-fill border border-line rounded-6 text-[12px]"
                >
                  <div className="flex items-center gap-8 truncate pr-10">
                    <span className="text-meta shrink-0">{fileIcon}</span>
                    <span className="text-ink truncate">{f.name}</span>
                    <span className="text-faint shrink-0 text-[11px]">({Math.round(f.size / 1024)} KB)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(i)}
                    className="text-faint hover:text-red p-2"
                    aria-label={`Remove ${f.name}`}
                  >
                    {closeIcon}
                  </button>
                </div>
              ))}
            </div>
          )}

          {uploading && (
            <div>
              <div className="flex justify-between text-[11px] text-meta mb-4">
                <span>Uploading and extracting chunks…</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-4 bg-fill rounded-full overflow-hidden">
                <div
                  className="h-full bg-ink transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-8 pt-8 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="h-[32px] px-14 rounded-6 border border-line bg-white font-sans text-[12.5px] font-medium text-ink hover:bg-[#FCFCFB] transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || files.length === 0}
              className="h-[32px] px-14 rounded-6 bg-ink text-white font-sans text-[12.5px] font-medium hover:bg-[#26241F] transition-colors disabled:opacity-50 flex items-center gap-6"
            >
              {uploading ? (
                <>
                  <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Uploading…
                </>
              ) : (
                `Add ${files.length > 0 ? files.length : ""} ${files.length === 1 ? "document" : "documents"}`
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
