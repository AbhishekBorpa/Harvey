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

type CiteCheckFinding = {
  id: string;
  rawCitation: string;
  start: number;
  end: number;
  status: "verified" | "needs_review" | "issue_found";
  reason: string;
  docQuery: string | null;
  requestedPage: number | null;
  quote: string | null;
  matchedDocument: {
    id: string;
    name: string;
    matterId: string | null;
    page: number | null;
    excerpt: string | null;
  } | null;
  suggestedFix: {
    label: string;
    replacement: string;
  } | null;
};

type CiteCheckSummary = {
  total: number;
  verified: number;
  needs_review: number;
  issue_found: number;
};

type PlaybookFinding = {
  id: string;
  clause: string;
  requirement: string;
  source: "playbook" | "firm_guidance";
  status: "compliant" | "deviation" | "missing";
  reason: string;
  matchedExcerpt: string | null;
  redlineSuggestion: {
    label: string;
    insertText: string;
  } | null;
};

type PlaybookReviewSummary = {
  total: number;
  compliant: number;
  deviation: number;
  missing: number;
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
  const [rightTab, setRightTab] = React.useState<"versions" | "cite-check" | "playbook">("versions");
  const [citeChecking, setCiteChecking] = React.useState(false);
  const [citeSummary, setCiteSummary] = React.useState<CiteCheckSummary | null>(null);
  const [citeFindings, setCiteFindings] = React.useState<CiteCheckFinding[]>([]);
  const [citeError, setCiteError] = React.useState<string | null>(null);
  const [playbookId, setPlaybookId] = React.useState<"msa" | "nda" | "dpa">("msa");
  const [playbookReviewing, setPlaybookReviewing] = React.useState(false);
  const [playbookSummary, setPlaybookSummary] = React.useState<PlaybookReviewSummary | null>(null);
  const [playbookFindings, setPlaybookFindings] = React.useState<PlaybookFinding[]>([]);
  const [playbookError, setPlaybookError] = React.useState<string | null>(null);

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

  const runCiteCheck = async (textOverride?: string) => {
    setRightTab("cite-check");
    setCiteChecking(true);
    setCiteError(null);
    try {
      const res = await fetch(`/api/drafts/${draftId}/cite-check`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ content: textOverride ?? draftText }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message ?? "Cite Check failed.");
      }
      setCiteSummary(data.summary as CiteCheckSummary);
      setCiteFindings((data.findings ?? []) as CiteCheckFinding[]);
    } catch (err) {
      setCiteError(err instanceof Error ? err.message : "Cite Check failed.");
    } finally {
      setCiteChecking(false);
    }
  };

  const applyCiteFix = (finding: CiteCheckFinding) => {
    if (!finding.suggestedFix) return;
    const updated = draftText.replace(finding.rawCitation, finding.suggestedFix.replacement);
    setDraftText(updated);
    setStatus(`Applied cite fix: ${finding.suggestedFix.label}.`);
    void runCiteCheck(updated);
  };

  const runPlaybookReview = async (selectedPlaybook = playbookId, textOverride?: string) => {
    setRightTab("playbook");
    setPlaybookReviewing(true);
    setPlaybookError(null);
    try {
      const res = await fetch(`/api/drafts/${draftId}/playbook-review`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ playbookId: selectedPlaybook, content: textOverride ?? draftText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Playbook review failed.");
      setPlaybookSummary(data.summary as PlaybookReviewSummary);
      setPlaybookFindings((data.findings ?? []) as PlaybookFinding[]);
    } catch (err) {
      setPlaybookError(err instanceof Error ? err.message : "Playbook review failed.");
    } finally {
      setPlaybookReviewing(false);
    }
  };

  const insertPlaybookRedline = (finding: PlaybookFinding) => {
    if (!finding.redlineSuggestion) return;
    const updated = `${draftText.trimEnd()}\n\n${finding.redlineSuggestion.insertText}\n`;
    setDraftText(updated);
    setStatus(`Inserted redline for ${finding.clause}. Use "Accept all" to commit tracked markup.`);
    void runPlaybookReview(playbookId, updated);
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
            onClick={() => void runCiteCheck()}
            disabled={citeChecking}
            className="h-[30px] px-10 rounded-6 font-sans text-[12px] text-ink border border-line bg-white hover:bg-card flex items-center gap-5"
          >
            {citeChecking ? "Checking…" : "Cite check"}
          </Button>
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
        <div className="doc-view flex-1 min-w-0 flex flex-col bg-card overflow-y-auto">
          <div className="toolbar sticky top-0 z-10 flex-shrink-0 h-[40px] flex items-center justify-between px-24 border-b border-line bg-card/90 backdrop-blur-sm">
            <div className="flex items-center gap-10">
              <span className="text-[11.5px] text-meta font-medium">Page 1 of {pageCount}</span>
              <span className="w-[1px] h-[12px] bg-divider-subtle" />
              <span className="text-[11.5px] text-meta">{wordCount.toLocaleString()} words</span>
              {selectedVersion !== currentVersion && (
                <span className="ml-4 px-6 py-0.5 rounded-4 bg-amber-badge-bg text-amber-badge-text text-[11px] font-medium">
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
                className="w-full flex-1 min-h-[700px] resize-none border-0 bg-transparent font-sans text-[14px] leading-[1.65] text-ink-body outline-none font-normal"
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
          <div className="panel-header flex-shrink-0 h-[40px] flex items-center justify-between px-12 border-b border-line bg-card">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setRightTab("versions")}
                className={`px-8 py-4 rounded-6 text-[11.5px] font-medium transition-colors ${
                  rightTab === "versions" ? "bg-white text-ink border border-line" : "text-meta hover:text-ink"
                }`}
              >
                Versions ({versions.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setRightTab("cite-check");
                  if (!citeSummary && !citeChecking) void runCiteCheck();
                }}
                className={`px-8 py-4 rounded-6 text-[11.5px] font-medium transition-colors flex items-center gap-4 ${
                  rightTab === "cite-check" ? "bg-white text-ink border border-line" : "text-meta hover:text-ink"
                }`}
              >
                Cite Check
                {citeSummary && citeSummary.issue_found > 0 && (
                  <span className="px-4 py-0.5 rounded-full bg-error-bg text-red text-[10px] font-semibold">
                    {citeSummary.issue_found}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRightTab("playbook");
                  if (!playbookSummary && !playbookReviewing) void runPlaybookReview();
                }}
                className={`px-8 py-4 rounded-6 text-[11.5px] font-medium transition-colors ${
                  rightTab === "playbook" ? "bg-white text-ink border border-line" : "text-meta hover:text-ink"
                }`}
              >
                Playbook
              </button>
            </div>
            <span className="text-[11px] text-meta">v{currentVersion}</span>
          </div>

          {rightTab === "versions" ? (
            <>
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
                          ? "border-border-focus bg-fill text-ink"
                          : "border-line bg-white text-ink2 hover:bg-card hover:border-border-focus"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-[12.5px] font-medium flex items-center gap-6">
                          <span>Version {version.version}</span>
                          {isLatest && (
                            <span className="px-5 py-0.5 rounded-full bg-chip-green text-chip-green-text text-[9.5px] font-semibold uppercase">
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
            </>
          ) : rightTab === "cite-check" ? (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto p-12 flex flex-col gap-10">
                {citeSummary && (
                  <div className="grid grid-cols-3 gap-6">
                    <div className="rounded-8 border border-line bg-card p-8 text-center">
                      <div className="text-[14px] font-semibold text-green">{citeSummary.verified}</div>
                      <div className="text-[10.5px] text-meta">Verified</div>
                    </div>
                    <div className="rounded-8 border border-line bg-card p-8 text-center">
                      <div className="text-[14px] font-semibold text-amber">{citeSummary.needs_review}</div>
                      <div className="text-[10.5px] text-meta">Review</div>
                    </div>
                    <div className="rounded-8 border border-line bg-card p-8 text-center">
                      <div className="text-[14px] font-semibold text-red">{citeSummary.issue_found}</div>
                      <div className="text-[10.5px] text-meta">Issues</div>
                    </div>
                  </div>
                )}

                {citeChecking && (
                  <p className="text-[12px] text-meta p-8" role="status">
                    Verifying citations and quotes against permitted matter documents…
                  </p>
                )}
                {citeError && (
                  <p className="text-[12px] text-red p-8 rounded-8 border border-line bg-error-bg" role="alert">
                    {citeError}
                  </p>
                )}
                {!citeChecking && !citeError && citeFindings.length === 0 && (
                  <div className="rounded-8 border border-line bg-card p-12 text-[12px] text-meta">
                    No inline citations detected yet. Use formats like{" "}
                    <code className="text-ink">[Agreement, p. 2]</code> or{" "}
                    <code className="text-ink">(Memo, p. 4)</code> and run Cite Check.
                  </div>
                )}

                {citeFindings.map((finding) => {
                  const badgeStyle =
                    finding.status === "verified"
                      ? "bg-chip-green text-green"
                      : finding.status === "needs_review"
                        ? "bg-amber-cell-bg text-amber"
                        : "bg-error-bg text-red";
                  const badgeLabel =
                    finding.status === "verified"
                      ? "Verified"
                      : finding.status === "needs_review"
                        ? "Needs review"
                        : "Issue found";

                  return (
                    <div
                      key={finding.id}
                      className="rounded-8 border border-line bg-white p-10 flex flex-col gap-6"
                    >
                      <div className="flex items-center justify-between gap-6">
                        <span className="text-[12px] font-semibold text-ink truncate">
                          {finding.rawCitation}
                        </span>
                        <span className={`px-6 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${badgeStyle}`}>
                          {badgeLabel}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-ink2 leading-[1.4]">{finding.reason}</p>
                      {finding.quote && (
                        <blockquote className="border-l-2 border-line pl-8 text-[11px] italic text-meta">
                          &ldquo;{finding.quote}&rdquo;
                        </blockquote>
                      )}
                      {finding.matchedDocument && (
                        <div className="rounded-6 bg-card border border-line p-8 flex flex-col gap-4">
                          <div className="flex items-center justify-between gap-6 text-[11px]">
                            <Link
                              href={`/documents/${finding.matchedDocument.id}${finding.matchedDocument.page ? `?page=${finding.matchedDocument.page}` : ""}`}
                              className="font-medium text-ink hover:underline truncate"
                            >
                              {finding.matchedDocument.name}
                            </Link>
                            {finding.matchedDocument.page && (
                              <span className="text-meta shrink-0">p. {finding.matchedDocument.page}</span>
                            )}
                          </div>
                          {finding.matchedDocument.excerpt && (
                            <p className="text-[11px] text-meta leading-[1.4]">
                              {finding.matchedDocument.excerpt}
                            </p>
                          )}
                        </div>
                      )}
                      {finding.suggestedFix && (
                        <div className="pt-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => applyCiteFix(finding)}
                            className="h-[26px] px-8 text-[11px] border border-line bg-card hover:bg-fill text-ink"
                          >
                            Apply fix: {finding.suggestedFix.label}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="panel-footer flex-shrink-0 border-t border-line p-12 bg-card">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-meta">Scoped to permitted matter docs</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void runCiteCheck()}
                    disabled={citeChecking}
                    className="h-[26px] px-9 text-[11px] bg-white border border-line"
                  >
                    Re-check
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto p-12 flex flex-col gap-10">
                <div className="flex items-center gap-6">
                  <select
                    aria-label="Select contract playbook"
                    value={playbookId}
                    onChange={(e) => {
                      const next = e.target.value as "msa" | "nda" | "dpa";
                      setPlaybookId(next);
                      void runPlaybookReview(next);
                    }}
                    className="flex-1 h-[30px] px-8 rounded-6 border border-line bg-white text-[12px] text-ink"
                  >
                    <option value="msa">Master Services Agreement (MSA)</option>
                    <option value="nda">Mutual NDA</option>
                    <option value="dpa">Data Processing Addendum (DPA)</option>
                  </select>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void runPlaybookReview()}
                    disabled={playbookReviewing}
                    className="h-[30px] px-10 text-[11.5px] border border-line bg-card hover:bg-fill text-ink shrink-0"
                  >
                    {playbookReviewing ? "Reviewing…" : "Review"}
                  </Button>
                </div>

                {playbookSummary && (
                  <div className="grid grid-cols-3 gap-6">
                    <div className="rounded-8 border border-line bg-card p-8 text-center">
                      <div className="text-[14px] font-semibold text-green">{playbookSummary.compliant}</div>
                      <div className="text-[10.5px] text-meta">Compliant</div>
                    </div>
                    <div className="rounded-8 border border-line bg-card p-8 text-center">
                      <div className="text-[14px] font-semibold text-amber">{playbookSummary.deviation}</div>
                      <div className="text-[10.5px] text-meta">Deviation</div>
                    </div>
                    <div className="rounded-8 border border-line bg-card p-8 text-center">
                      <div className="text-[14px] font-semibold text-red">{playbookSummary.missing}</div>
                      <div className="text-[10.5px] text-meta">Missing</div>
                    </div>
                  </div>
                )}

                {playbookError && (
                  <p className="text-[12px] text-red p-8 rounded-8 border border-line bg-error-bg" role="alert">
                    {playbookError}
                  </p>
                )}

                {playbookFindings.map((finding) => {
                  const badgeStyle =
                    finding.status === "compliant"
                      ? "bg-chip-green text-green"
                      : finding.status === "deviation"
                        ? "bg-amber-cell-bg text-amber"
                        : "bg-error-bg text-red";
                  const badgeLabel =
                    finding.status === "compliant"
                      ? "Compliant"
                      : finding.status === "deviation"
                        ? "Deviation"
                        : "Missing";

                  return (
                    <div
                      key={finding.id}
                      className="rounded-8 border border-line bg-white p-10 flex flex-col gap-6"
                    >
                      <div className="flex items-center justify-between gap-6">
                        <span className="text-[12px] font-semibold text-ink truncate">{finding.clause}</span>
                        <span className={`px-6 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${badgeStyle}`}>
                          {badgeLabel}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-ink2 leading-[1.4] m-0">{finding.reason}</p>
                      {finding.matchedExcerpt && (
                        <p className="text-[11px] text-meta bg-card border border-line rounded-6 p-6 m-0 leading-[1.4]">
                          {finding.matchedExcerpt}
                        </p>
                      )}
                      {finding.redlineSuggestion && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => insertPlaybookRedline(finding)}
                          className="h-[26px] px-8 text-[11px] border border-line bg-card hover:bg-fill text-ink self-start"
                        >
                          {finding.redlineSuggestion.label}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="panel-footer flex-shrink-0 border-t border-line p-12 bg-card">
                <span className="text-[11px] text-meta">Includes active firm guidance rules</span>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
