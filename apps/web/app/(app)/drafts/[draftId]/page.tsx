"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Pill } from "@harvey/ui";

type Version = {
  id: string;
  version: number;
  extractedText: string | null;
  pageCount: number | null;
  createdAt: string;
};

export default function DraftEditorPage({ params }: { params: Promise<{ draftId: string }> }) {
  const resolved = React.use(params);
  const draftId = resolved.draftId;
  const [title, setTitle] = React.useState("Draft");
  const [draftText, setDraftText] = React.useState("");
  const [savedText, setSavedText] = React.useState("");
  const [versions, setVersions] = React.useState<Version[]>([]);
  const [currentVersion, setCurrentVersion] = React.useState(0);
  const [selectedVersion, setSelectedVersion] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);

  const loadDraft = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setStatus(null);
    try {
      const [documentResponse, versionsResponse] = await Promise.all([
        fetch(`/api/documents/${draftId}`, { credentials: "include", cache: "no-store" }),
        fetch(`/api/documents/${draftId}/versions`, { credentials: "include", cache: "no-store" }),
      ]);
      const [documentData, versionsData] = await Promise.all([
        documentResponse.json(),
        versionsResponse.json(),
      ]);
      if (!documentResponse.ok) throw new Error(documentData.error?.message ?? "Could not load this draft.");
      if (!versionsResponse.ok) throw new Error(versionsData.error?.message ?? "Could not load draft versions.");
      if (documentData.document?.documentType !== "draft") {
        throw new Error("This document is not a saved draft.");
      }

      const nextVersions = versionsData.versions as Version[];
      const activeVersion = nextVersions.find((version) => version.version === documentData.document.currentVersion);
      if (!activeVersion) throw new Error("The current draft version is unavailable.");
      const activeText = activeVersion.extractedText ?? "";
      setTitle(documentData.document.name);
      setVersions(nextVersions);
      setCurrentVersion(activeVersion.version);
      setSelectedVersion(activeVersion.version);
      setDraftText(activeText);
      setSavedText(activeText);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load this draft.");
    } finally {
      setLoading(false);
    }
  }, [draftId]);

  React.useEffect(() => {
    void loadDraft();
  }, [loadDraft]);

  const saveVersion = async () => {
    if (!draftText.trim()) {
      setStatus("Draft is empty.");
      return;
    }
    if (draftText === savedText) {
      setStatus("No unsaved changes.");
      return;
    }
    setSaving(true);
    setStatus("Saving...");
    try {
      const response = await fetch(`/api/documents/${draftId}/versions`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "If-Match": String(currentVersion),
        },
        body: JSON.stringify({ content_text: draftText, name: title }),
      });
      const data = await response.json();
      if (!response.ok) {
        setStatus(response.status === 409
          ? "This draft changed in another session. Reload the latest version before saving."
          : data.error?.message ?? "Save failed.");
        return;
      }
      const savedVersion = data.version as Version;
      setVersions((current) => [...current.filter((version) => version.version !== savedVersion.version), savedVersion]);
      setCurrentVersion(savedVersion.version);
      setSelectedVersion(savedVersion.version);
      setSavedText(draftText);
      setStatus(`Saved version ${savedVersion.version}.`);
    } catch {
      setStatus("Save failed. Check your connection and reload before retrying.");
    } finally {
      setSaving(false);
    }
  };

  const selectVersion = (version: Version) => {
    const text = version.extractedText ?? "";
    setSelectedVersion(version.version);
    setDraftText(text);
    setSavedText(text);
    setStatus(`Viewing version ${version.version}.`);
  };

  const reload = () => {
    if (draftText !== savedText && !window.confirm("Discard unsaved draft changes and reload?")) return;
    void loadDraft();
  };

  const wordCount = draftText.trim() ? draftText.trim().split(/\s+/).length : 0;
  const pageCount = Math.max(1, Math.ceil(draftText.length / 4000));

  if (loading) {
    return <main className="main p-[48px_32px] text-[13.5px] text-meta" role="status">Loading draft...</main>;
  }
  if (loadError) {
    return (
      <main className="main flex items-center gap-12 p-[48px_32px]" role="alert">
        <p className="text-[13.5px] text-meta">{loadError}</p>
        <Button variant="ghost" size="sm" onClick={() => void loadDraft()}>Retry</Button>
      </main>
    );
  }

  return (
    <main className="main flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
      <div className="editor-header flex-shrink-0 h-[52px] flex items-center justify-between px-24 border-b border-line bg-white">
        <div className="flex items-center gap-10 min-w-0">
          <Link
            href="/drafts"
            className="flex items-center gap-5 text-[12px] font-medium text-meta hover:text-ink no-underline pr-10 border-r border-line shrink-0"
          >
            ← Drafts
          </Link>
          <span className="text-[13.5px] font-semibold text-ink truncate max-w-[420px]">{title}</span>
          <Pill variant="green" className="inline-flex items-center gap-5 h-[20px] px-7 rounded-5 bg-green-pill-bg border-green-pill-border font-sans text-[11px] font-medium text-green shrink-0">
            <span className="i w-[5px] h-[5px] rounded-full bg-green" />
            Version {currentVersion}
          </Pill>
        </div>
        <div className="flex items-center gap-8 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const dataStr = "data:text/plain;charset=utf-8," + encodeURIComponent(draftText);
              const a = document.createElement("a");
              a.href = dataStr;
              a.download = `${title.replace(/[^a-zA-Z0-9_-]/g, "_")}.docx`;
              a.click();
            }}
            className="h-[30px] px-10 rounded-6 font-sans text-[12px] text-ink2 border border-line bg-white hover:bg-card flex items-center gap-5"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 2.8v7.4M5 7.4 8 10.4l3-3M2.8 11.6v1.2a1.4 1.4 0 0 0 1.4 1.4h7.6a1.4 1.4 0 0 0 1.4-1.4v-1.2"/>
            </svg>
            Export .docx
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDraftText((t) => t.replace(/~~.*?~~/g, "").replace(/\+\+(.*?)\+\+/g, "$1"))}
            className="h-[30px] px-10 rounded-6 font-sans text-[12px] text-ink2 border border-line bg-white hover:bg-card"
          >
            Accept all
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDraftText(savedText)}
            className="h-[30px] px-10 rounded-6 font-sans text-[12px] text-ink2 border border-line bg-white hover:bg-card"
          >
            Reject all
          </Button>
          <Button
            variant="dark"
            size="sm"
            onClick={saveVersion}
            disabled={saving || draftText === savedText}
            className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium"
          >
            {saving ? "Saving…" : "Save version"}
          </Button>
        </div>
      </div>

      <div className="editor-body flex-1 min-h-0 flex overflow-hidden">
        <div className="doc-view flex-1 min-w-0 flex flex-col bg-[#F9F9F8] overflow-y-auto">
          <div className="toolbar sticky top-0 z-10 flex-shrink-0 h-[40px] flex items-center justify-between px-24 border-b border-line bg-[#FAF9F7]/90 backdrop-blur-sm">
            <div className="flex items-center gap-10">
              <span className="text-[11.5px] text-meta font-medium">Page 1 of {pageCount}</span>
              <span className="w-[1px] h-[12px] bg-[#E5E4E0]" />
              <span className="text-[11.5px] text-meta">{wordCount.toLocaleString()} words</span>
              {selectedVersion !== currentVersion && (
                <span className="ml-4 px-6 py-0.5 rounded-4 bg-[#FEF3C7] text-[#92400E] text-[11px] font-medium">
                  Viewing v{selectedVersion} (Read-only)
                </span>
              )}
            </div>
            <div className="flex items-center gap-6">
              <span className="text-[11px] text-faint">
                {draftText !== savedText ? "● Unsaved edits" : "✓ All changes saved"}
              </span>
            </div>
          </div>

          <div className="py-24 px-20 flex-1 flex justify-center">
            <div className="w-full max-w-[800px] bg-white border border-line rounded-8 shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-[48px_56px] min-h-[820px] flex flex-col">
              <textarea
                value={draftText}
                onChange={(event) => setDraftText(event.target.value)}
                className="w-full flex-1 min-h-[700px] resize-none border-0 bg-transparent font-sans text-[14px] leading-[1.65] text-[#22201D] outline-none font-normal"
                aria-label="Draft text"
                placeholder="Start drafting legal agreements or paste clauses…"
              />
              {status && (
                <div className="mt-16 pt-10 border-t border-line text-[11.5px] text-meta flex items-center gap-6" role="status">
                  <span className="w-4 h-4 rounded-full bg-meta" />
                  {status}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="changes-panel w-[320px] shrink-0 flex flex-col border-l border-line bg-white">
          <div className="panel-header flex-shrink-0 h-[40px] flex items-center justify-between px-16 border-b border-line bg-card">
            <span className="text-[12px] font-semibold text-ink">Version history ({versions.length})</span>
            <span className="text-[11px] text-meta">Latest v{currentVersion}</span>
          </div>
          <div className="changes-list flex-1 min-h-0 overflow-y-auto p-12">
            {[...versions].reverse().map((version) => {
              const isSelected = selectedVersion === version.version;
              const isLatest = currentVersion === version.version;
              return (
                <button
                  key={version.id}
                  type="button"
                  onClick={() => selectVersion(version)}
                  aria-current={isSelected ? "true" : undefined}
                  className={`mb-8 flex w-full flex-col gap-3 rounded-7 border p-[9px_11px] text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "border-[#D5D3CD] bg-[#F6F5F4] text-ink"
                      : "border-line bg-white text-ink2 hover:bg-card hover:border-[#D5D3CD]"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[12.5px] font-medium flex items-center gap-6">
                      <span>Version {version.version}</span>
                      {isLatest && (
                        <span className="px-5 py-0.5 rounded-full bg-[#EBF3EF] text-[#2D5A43] text-[9.5px] font-semibold uppercase">
                          Latest
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-faint">
                      {version.pageCount ?? 1} pg
                    </span>
                  </div>
                  <time className="text-[11px] text-meta" dateTime={version.createdAt}>
                    {new Date(version.createdAt).toLocaleString()}
                  </time>
                </button>
              );
            })}
          </div>
          <div className="panel-footer flex-shrink-0 border-t border-line p-12 bg-card">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-meta">Saved versions are retained</span>
              <Button variant="ghost" size="sm" onClick={reload} className="h-[26px] px-9 text-[11px] bg-white border border-line">
                Reload
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
