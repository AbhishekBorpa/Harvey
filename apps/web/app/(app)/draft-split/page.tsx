"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Pill } from "@harvey/ui";

type DraftItem = {
  id: string;
  name: string;
  currentVersion: number;
};

type PlaybookFinding = {
  id: string;
  clause: string;
  status: "compliant" | "deviation" | "missing";
  reason: string;
  redlineSuggestion: { label: string; insertText: string } | null;
};

type CiteFinding = {
  id: string;
  rawCitation: string;
  status: "verified" | "needs_review" | "issue_found";
  reason: string;
  suggestedFix: { label: string; replacement: string } | null;
};

const FALLBACK_DRAFT_TEXT = [
  "This Termination Notice is given by Supplier (\"Supplier\") to Customer (\"Customer\") in respect of the Supply Agreement dated 14 August 2026 between the parties (the \"Agreement\").",
  "The Supplier may terminate this Agreement on thirty (30) days' written notice, and the Customer shall have no claim against the Supplier.",
  "The aggregate liability of each party under this Agreement shall not exceed the fees paid or payable in the twelve (12) months immediately preceding termination.",
].join("\n\n");

export default function DraftSplitViewPage() {
  const [drafts, setDrafts] = React.useState<DraftItem[]>([]);
  const [selectedDraftId, setSelectedDraftId] = React.useState("");
  const [version, setVersion] = React.useState(1);
  const [draftText, setDraftText] = React.useState(FALLBACK_DRAFT_TEXT);
  const [originalText, setOriginalText] = React.useState(FALLBACK_DRAFT_TEXT);
  const [trackedChanges, setTrackedChanges] = React.useState(true);
  const [prompt, setPrompt] = React.useState("");
  const [statusNote, setStatusNote] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const [playbookFindings, setPlaybookFindings] = React.useState<PlaybookFinding[]>([]);
  const [citeFindings, setCiteFindings] = React.useState<CiteFinding[]>([]);
  const [refinements, setRefinements] = React.useState<Array<{ prompt: string; reply: string }>>([]);

  const loadDraftContent = React.useCallback(async (draftId: string) => {
    const [docRes, verRes] = await Promise.all([
      fetch(`/api/documents/${draftId}`, { credentials: "include", cache: "no-store" }),
      fetch(`/api/documents/${draftId}/versions`, { credentials: "include", cache: "no-store" }),
    ]);
    if (!docRes.ok || !verRes.ok) return;
    const [docData, verData] = await Promise.all([docRes.json(), verRes.json()]);
    const verNum = docData.document?.currentVersion ?? 1;
    setVersion(verNum);
    const activeVer = (verData.versions ?? []).find(
      (v: { version: number; extractedText?: string }) => v.version === verNum,
    );
    if (activeVer?.extractedText) {
      setDraftText(activeVer.extractedText);
      setOriginalText(activeVer.extractedText);
      setPlaybookFindings([]);
      setCiteFindings([]);
    }
  }, []);

  React.useEffect(() => {
    fetch("/api/drafts", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = (d?.drafts ?? []) as DraftItem[];
        setDrafts(list);
        if (list[0]) {
          setSelectedDraftId(list[0].id);
          void loadDraftContent(list[0].id);
        }
      })
      .catch(() => {});
  }, [loadDraftContent]);

  const runPlaybookReview = async () => {
    if (!selectedDraftId) {
      setError("Select or create a draft first to run Playbook Review.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/drafts/${selectedDraftId}/playbook-review`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ playbookId: "msa", content: draftText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Playbook review failed.");
      const findings = (data.findings ?? []) as PlaybookFinding[];
      setPlaybookFindings(findings);
      setRefinements((prev) => [
        ...prev,
        {
          prompt: "Run firm MSA Playbook Review against current draft",
          reply: `Playbook Review complete: ${findings.length} finding(s) (${findings.filter((f) => f.status !== "compliant").length} requiring attention).`,
        },
      ]);
      setStatusNote("Playbook review complete");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Playbook review failed.");
    } finally {
      setBusy(false);
    }
  };

  const runCiteCheck = async () => {
    if (!selectedDraftId) {
      setError("Select or create a draft first to run Cite Check.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/drafts/${selectedDraftId}/cite-check`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ content: draftText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Cite check failed.");
      const findings = (data.findings ?? []) as CiteFinding[];
      setCiteFindings(findings);
      setRefinements((prev) => [
        ...prev,
        {
          prompt: "Verify citations & pin-cites in current draft",
          reply: `Cite Check complete: ${findings.length} citation(s) checked.`,
        },
      ]);
      setStatusNote("Cite check complete");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cite check failed.");
    } finally {
      setBusy(false);
    }
  };

  const applyRedline = (insertText: string, label: string, findingId: string) => {
    setDraftText((prev) => `${prev.trimEnd()}\n\n${insertText}`);
    setPlaybookFindings((prev) => prev.filter((f) => f.id !== findingId));
    setStatusNote(`Inserted: ${label}`);
  };

  const applyCiteFix = (rawCitation: string, replacement: string, findingId: string) => {
    setDraftText((prev) => (prev.includes(rawCitation) ? prev.replace(rawCitation, replacement) : `${prev}\n${replacement}`));
    setCiteFindings((prev) => prev.filter((f) => f.id !== findingId));
    setStatusNote("Applied citation fix");
  };

  const handleApplyPrompt = () => {
    const text = prompt.trim();
    if (!text) return;
    setRefinements((prev) => [
      ...prev,
      { prompt: text, reply: `Applied refinement (“${text}”) to draft v${version}.` },
    ]);
    setDraftText((prev) => `${prev.trimEnd()}\n\n${text}`);
    setPrompt("");
    setStatusNote("Updated draft");
  };

  const saveVersion = async () => {
    if (!selectedDraftId) {
      setVersion((v) => v + 1);
      setOriginalText(draftText);
      setStatusNote(`Saved local v${version + 1} (no backend draft selected)`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/drafts/${selectedDraftId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content_text: draftText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Failed to save version.");
      const nextVer = data.draft?.currentVersion ?? version + 1;
      setVersion(nextVer);
      setOriginalText(draftText);
      setStatusNote(`Saved v${nextVer} to Vault`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save version.");
    } finally {
      setBusy(false);
    }
  };

  const hasChanges = draftText !== originalText;
  const selectedDraftName = drafts.find((d) => d.id === selectedDraftId)?.name ?? "Termination notice";

  return (
    <main className="main cols flex-1 min-w-0 flex min-h-screen lg:h-screen lg:overflow-hidden">
      {/* Left: Assistant & Review Rail */}
      <div className="left w-full lg:w-[calc(50%-12px)] border-b lg:border-b-0 lg:border-r border-line flex flex-col">
        <div className="shrink-0 h-[52px] flex items-center justify-between gap-10 px-20 border-b border-line">
          <div className="flex items-center gap-8 min-w-0">
            <span className="text-[13.5px] font-medium tracking-[-0.006em] truncate text-ink">
              Draft split view
            </span>
            {drafts.length > 0 ? (
              <select
                aria-label="Select draft"
                value={selectedDraftId}
                onChange={(e) => {
                  setSelectedDraftId(e.target.value);
                  void loadDraftContent(e.target.value);
                }}
                className="h-[28px] px-8 rounded-6 border border-line bg-white text-[12px] text-ink outline-none max-w-[200px]"
              >
                {drafts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} (v{d.currentVersion})
                  </option>
                ))}
              </select>
            ) : (
              <Link href="/drafts" className="text-[12px] text-blue hover:underline">
                Create draft →
              </Link>
            )}
          </div>
          <div className="flex items-center gap-6">
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => void runPlaybookReview()}
              className="h-[28px] px-10 border border-line bg-white text-[12px] hover:bg-hover-ghost-bg"
            >
              Playbook Review
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => void runCiteCheck()}
              className="h-[28px] px-10 border border-line bg-white text-[12px] hover:bg-hover-ghost-bg"
            >
              Cite Check
            </Button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-20">
          <div className="max-w-[780px] mx-auto flex flex-col gap-16">
            {error && (
              <div className="p-10 rounded-8 border border-[var(--red)]/40 bg-chip-pdf text-[12px] text-red">
                {error}
              </div>
            )}

            <div className="flex justify-end">
              <div className="max-w-[82%] bg-fill rounded-[14px_14px_4px_14px] px-14 py-10 text-[13.5px] leading-[1.5] text-ink">
                Review {selectedDraftName} against firm playbook standards, verify citations, and prepare redlines.
              </div>
            </div>

            {refinements.map((item, idx) => (
              <React.Fragment key={idx}>
                <div className="flex justify-end">
                  <div className="max-w-[82%] bg-fill rounded-[14px_14px_4px_14px] px-14 py-10 text-[13.5px] leading-[1.5] text-ink">
                    {item.prompt}
                  </div>
                </div>
                <div className="text-[13px] leading-[1.6] text-ink2">{item.reply}</div>
              </React.Fragment>
            ))}

            {playbookFindings.length > 0 && (
              <div className="flex flex-col gap-8">
                <div className="text-[11.5px] font-semibold uppercase tracking-wide text-meta">
                  Playbook Findings
                </div>
                {playbookFindings.map((f) => (
                  <div key={f.id} className="rounded-8 border border-line bg-white p-12 flex flex-col gap-6">
                    <div className="flex items-center justify-between gap-8">
                      <span className="text-[12.5px] font-semibold text-ink">{f.clause}</span>
                      <span
                        className={`px-6 py-1 rounded-full text-[10.5px] font-semibold ${
                          f.status === "compliant"
                            ? "bg-chip-green text-green"
                            : f.status === "missing"
                              ? "bg-chip-pdf text-red"
                              : "bg-[var(--amber)]/10 text-amber"
                        }`}
                      >
                        {f.status}
                      </span>
                    </div>
                    <p className="text-[12px] text-ink2 m-0">{f.reason}</p>
                    {f.redlineSuggestion && (
                      <div className="flex items-center justify-between gap-8 pt-6 border-t border-divider-kv">
                        <span className="text-[11.5px] text-meta truncate">{f.redlineSuggestion.label}</span>
                        <div className="flex items-center gap-6 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              applyRedline(
                                f.redlineSuggestion!.insertText,
                                f.redlineSuggestion!.label,
                                f.id,
                              )
                            }
                            className="h-[24px] px-8 rounded-4 bg-ink text-white text-[11px] font-medium hover:bg-hover-dark cursor-pointer"
                          >
                            Accept redline
                          </button>
                          <button
                            type="button"
                            onClick={() => setPlaybookFindings((prev) => prev.filter((x) => x.id !== f.id))}
                            className="h-[24px] px-8 rounded-4 border border-line bg-white text-[11px] text-meta hover:text-ink cursor-pointer"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {citeFindings.length > 0 && (
              <div className="flex flex-col gap-8">
                <div className="text-[11.5px] font-semibold uppercase tracking-wide text-meta">
                  Cite Check Findings
                </div>
                {citeFindings.map((c) => (
                  <div key={c.id} className="rounded-8 border border-line bg-white p-12 flex flex-col gap-6">
                    <div className="flex items-center justify-between gap-8">
                      <span className="text-[12.5px] font-semibold text-ink">{c.rawCitation}</span>
                      <span
                        className={`px-6 py-1 rounded-full text-[10.5px] font-semibold ${
                          c.status === "verified"
                            ? "bg-chip-green text-green"
                            : c.status === "issue_found"
                              ? "bg-chip-pdf text-red"
                              : "bg-[var(--amber)]/10 text-amber"
                        }`}
                      >
                        {c.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-[12px] text-ink2 m-0">{c.reason}</p>
                    {c.suggestedFix && (
                      <div className="flex items-center justify-end gap-6 pt-6 border-t border-divider-kv">
                        <button
                          type="button"
                          onClick={() =>
                            applyCiteFix(c.rawCitation, c.suggestedFix!.replacement, c.id)
                          }
                          className="h-[24px] px-8 rounded-4 bg-ink text-white text-[11px] font-medium hover:bg-hover-dark cursor-pointer"
                        >
                          {c.suggestedFix.label}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 p-16 border-t border-line bg-white">
          <div className="max-w-[780px] mx-auto">
            <div className="bg-fill rounded-12 flex flex-col p-10">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    handleApplyPrompt();
                  }
                }}
                placeholder="Insert clause or refinement (⌘↵ to apply)…"
                rows={2}
                className="w-full border-none bg-transparent resize-none outline-none font-sans text-[13.5px] leading-[1.45] text-ink px-6"
              />
              <div className="flex items-center justify-end gap-6 pt-6">
                <button
                  type="button"
                  onClick={handleApplyPrompt}
                  className="h-[28px] px-12 rounded-7 bg-ink text-white font-sans text-[12px] font-medium flex items-center gap-6 hover:bg-hover-dark cursor-pointer"
                >
                  Apply to document
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Live Document Editor */}
      <div className="right flex-1 min-w-0 flex flex-col">
        <div className="shrink-0 h-[52px] flex flex-wrap items-center justify-between gap-8 px-20 border-b border-line">
          <div className="flex items-center gap-8 min-w-0">
            <span className="text-[13px] font-medium text-ink truncate">
              {selectedDraftName} — v{version}
            </span>
            <button type="button" onClick={() => setTrackedChanges((prev) => !prev)} className="cursor-pointer">
              <Pill
                variant="green"
                className="inline-flex items-center gap-5 h-[20px] px-7 rounded-5 bg-green-pill-bg border-green-pill-border font-sans text-[11px] font-medium text-green"
              >
                <span className="w-[5px] h-[5px] rounded-full bg-green" />
                {trackedChanges ? "Tracked changes on" : "Tracked changes off"}
              </Pill>
            </button>
            {statusNote && <span className="text-[11.5px] text-meta">{statusNote}</span>}
          </div>
          <div className="flex items-center gap-8">
            {hasChanges && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDraftText(originalText);
                  setStatusNote("Reverted unsaved changes");
                }}
                className="h-[30px] px-10 rounded-6 font-sans text-[12px] text-ink border border-line bg-white hover:bg-hover-ghost-bg"
              >
                Revert
              </Button>
            )}
            <Button
              variant="dark"
              size="sm"
              disabled={busy}
              onClick={() => void saveVersion()}
              className="h-[30px] px-12 rounded-6 font-sans text-[12px] font-medium"
            >
              {busy ? "Saving…" : "Save version"}
            </Button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-24 flex flex-col gap-16">
          {trackedChanges && hasChanges && (
            <div className="rounded-8 border border-green-pill-border bg-green-pill-bg px-12 py-8 text-[12px] text-green">
              Uncommitted edits ready — click <b>Save version</b> to persist v{version + 1} in Vault.
            </div>
          )}
          <textarea
            aria-label="Draft document editor"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            className="flex-1 w-full min-h-[420px] p-16 rounded-10 border border-line bg-white font-sans text-[13.5px] leading-[1.65] text-ink-body outline-none resize-none"
          />
        </div>
      </div>
    </main>
  );
}
