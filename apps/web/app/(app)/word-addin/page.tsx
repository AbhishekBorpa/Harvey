"use client";

import * as React from "react";
import { detectOfficeHost } from "@/lib/office-bridge";

const FALLBACK_CLAUSE =
  "12.4 Notwithstanding clause 12.1, the Supplier may terminate this Agreement on thirty (30) days’ written notice, and the Customer shall have no claim against the Supplier in respect of any loss arising from such termination, whether direct or indirect, and including any loss of profit, loss of revenue or loss of anticipated savings.";

const FALLBACK_REWRITTEN =
  "12.4 Either party may terminate this Agreement on thirty (30) days’ written notice. Neither party shall be liable to the other for any loss arising from such termination, save that each party’s aggregate liability under this Agreement shall not exceed the fees paid or payable in the twelve (12) months immediately preceding termination.";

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

export default function WordAddInPage() {
  const [drafts, setDrafts] = React.useState<DraftItem[]>([]);
  const [selectedDraftId, setSelectedDraftId] = React.useState<string>("");
  const [currentVersion, setCurrentVersion] = React.useState<number>(1);
  const [clauseText, setClauseText] = React.useState(FALLBACK_CLAUSE);
  const [insertedClause, setInsertedClause] = React.useState<string | null>(null);
  const [selectionActive, setSelectionActive] = React.useState(true);
  const [scope, setScope] = React.useState<"selection" | "document">("selection");
  const [prompt, setPrompt] = React.useState("");
  const [actionNote, setActionNote] = React.useState<string | null>(null);
  const [playbookFindings, setPlaybookFindings] = React.useState<PlaybookFinding[]>([]);
  const [citeFindings, setCiteFindings] = React.useState<CiteFinding[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [extraMessages, setExtraMessages] = React.useState<Array<{ role: "user" | "assistant"; text: string }>>([]);

  const loadDraftContent = React.useCallback(async (draftId: string) => {
    const [docRes, verRes] = await Promise.all([
      fetch(`/api/documents/${draftId}`, { credentials: "include", cache: "no-store" }),
      fetch(`/api/documents/${draftId}/versions`, { credentials: "include", cache: "no-store" }),
    ]);
    if (!docRes.ok || !verRes.ok) return;
    const [docData, verData] = await Promise.all([docRes.json(), verRes.json()]);
    const verNum = docData.document?.currentVersion ?? 1;
    setCurrentVersion(verNum);
    const activeVer = (verData.versions ?? []).find((v: { version: number; extractedText?: string }) => v.version === verNum);
    if (activeVer?.extractedText) {
      setClauseText(activeVer.extractedText);
      setInsertedClause(null);
      setActionNote(`Loaded "${docData.document?.name}" (v${verNum}) from Vault.`);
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

  const runPlaybookCheck = async () => {
    if (!selectedDraftId) {
      setClauseText(FALLBACK_REWRITTEN);
      setActionNote("Applied fallback mutual liability cap rewrite.");
      return;
    }
    setBusy(true);
    setActionNote("Running Playbook Review against firm rules…");
    try {
      const res = await fetch(`/api/drafts/${selectedDraftId}/playbook-review`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ playbookId: "msa", content: clauseText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Playbook review failed.");
      setPlaybookFindings((data.findings ?? []) as PlaybookFinding[]);
      setCiteFindings([]);
      setActionNote(
        `Playbook Review: ${data.summary?.compliant ?? 0} compliant, ${data.summary?.deviation ?? 0} deviation(s), ${data.summary?.missing ?? 0} missing.`,
      );
    } catch (e) {
      setActionNote(e instanceof Error ? e.message : "Playbook review failed.");
    } finally {
      setBusy(false);
    }
  };

  const runCiteCheck = async () => {
    if (!selectedDraftId) {
      setActionNote("Select a saved draft from Vault to run Cite Check.");
      return;
    }
    setBusy(true);
    setActionNote("Running Cite Check against permitted matter docs…");
    try {
      const res = await fetch(`/api/drafts/${selectedDraftId}/cite-check`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ content: clauseText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Cite check failed.");
      setCiteFindings((data.findings ?? []) as CiteFinding[]);
      setPlaybookFindings([]);
      setActionNote(
        `Cite Check: ${data.summary?.verified ?? 0} verified, ${data.summary?.needs_review ?? 0} review, ${data.summary?.issue_found ?? 0} issue(s).`,
      );
    } catch (e) {
      setActionNote(e instanceof Error ? e.message : "Cite check failed.");
    } finally {
      setBusy(false);
    }
  };

  const saveDraftVersion = async () => {
    if (!selectedDraftId) return;
    setBusy(true);
    try {
      const selected = drafts.find((d) => d.id === selectedDraftId);
      const res = await fetch(`/api/documents/${selectedDraftId}/versions`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "If-Match": String(currentVersion),
        },
        body: JSON.stringify({
          content_text: insertedClause ? `${clauseText}\n\n${insertedClause}` : clauseText,
          name: selected?.name ?? "Word Draft",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Save failed.");
      const nextVer = data.version?.version ?? currentVersion + 1;
      setCurrentVersion(nextVer);
      setActionNote(`Saved version ${nextVer} to Vault.`);
    } catch (e) {
      setActionNote(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSend = (textOverride?: string) => {
    const q = (textOverride ?? prompt).trim();
    if (!q) return;
    const contextLabel = scope === "selection" ? "active clause" : "full document";
    setExtraMessages((prev) => [
      ...prev,
      { role: "user", text: q },
      {
        role: "assistant",
        text: `Reviewed ${contextLabel} against your request (“${q}”). Use Playbook Review or Cite Check above to insert tracked-change redlines or verify pin-cites, then save directly to Vault.`,
      },
    ]);
    if (!textOverride) setPrompt("");
  };

  return (
    <div className="stage flex flex-col md:flex-row h-screen overflow-hidden">
      <div className="page flex-1 min-w-0 flex justify-center p-[26px]_[24px] overflow-y-auto bg-fill">
        <div className="sheet w-[min(620px,100%)] bg-white border border-line p-[32px]_[38px] text-ink">
          <div className="flex items-center justify-between gap-8 mb-14 pb-10 border-b border-line">
            <div className="flex items-center gap-8">
              <h1 className="m-0 text-[14px] font-semibold text-ink">Word Companion · Document Surface</h1>
              <span className="px-6 py-1 rounded-4 bg-fill border border-line text-[10.5px] text-meta">
                Host: {detectOfficeHost().host}
              </span>
            </div>
            <div className="flex items-center gap-8">
              <a
                href="/office/word-addin-manifest.xml"
                download="harvey-word-addin-manifest.xml"
                className="text-[11px] font-medium text-blue hover:underline"
              >
                Manifest XML
              </a>
              {selectedDraftId && (
                <span className="text-[11px] text-meta">Vault v{currentVersion}</span>
              )}
            </div>
          </div>
          <textarea
            aria-label="Document body"
            value={clauseText}
            onChange={(e) => setClauseText(e.target.value)}
            rows={12}
            className={`w-full border-0 outline-none resize-y text-[12.5px] leading-[1.7] text-ink2 bg-transparent ${
              selectionActive ? "selection:bg-[#DCE9F7]" : ""
            }`}
          />
          {insertedClause && (
            <p className="m-0 mt-10 text-[12px] leading-[1.65] text-ink bg-green-pill-bg px-8 py-6 rounded-6 border border-line">
              {insertedClause}
            </p>
          )}
        </div>
      </div>

      <aside className="pane w-full md:w-[360px] shrink-0 bg-white border-t md:border-t-0 md:border-l border-line flex flex-col h-[50vh] md:h-screen">
        <div className="phead flex-shrink-0 h-[48px] flex items-center justify-between gap-9 px-14 border-b border-line">
          <span className="text-[13px] font-semibold text-ink">Harvey for Word</span>
          {selectedDraftId && (
            <button
              type="button"
              onClick={() => void saveDraftVersion()}
              disabled={busy}
              className="h-[26px] px-10 rounded-6 bg-ink text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
            >
              Save to Vault
            </button>
          )}
        </div>

        <div className="p-12 border-b border-line bg-card flex flex-col gap-8">
          <select
            aria-label="Select Vault draft"
            value={selectedDraftId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedDraftId(id);
              if (id) void loadDraftContent(id);
            }}
            className="h-[30px] px-8 rounded-6 border border-line bg-white text-[12px] text-ink"
          >
            <option value="">Sample clause (offline prototype)</option>
            {drafts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} (v{d.currentVersion})
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-6">
            <button
              type="button"
              onClick={() => void runPlaybookCheck()}
              disabled={busy}
              className="h-[26px] px-9 rounded-6 border border-line bg-white text-[11.5px] font-medium text-ink hover:bg-fill cursor-pointer"
            >
              Playbook review
            </button>
            <button
              type="button"
              onClick={() => void runCiteCheck()}
              disabled={busy}
              className="h-[26px] px-9 rounded-6 border border-line bg-white text-[11.5px] font-medium text-ink hover:bg-fill cursor-pointer"
            >
              Cite check
            </button>
            <button
              type="button"
              onClick={() => {
                setScope((s) => (s === "selection" ? "document" : "selection"));
                setSelectionActive((v) => !v);
              }}
              className="h-[26px] px-9 rounded-6 border border-line bg-white text-[11.5px] text-meta hover:text-ink cursor-pointer"
            >
              {scope === "selection" ? "Scope: Selection" : "Scope: Doc"}
            </button>
          </div>
          {actionNote && <div className="text-[11px] text-meta">{actionNote}</div>}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-12 flex flex-col gap-8">
          {playbookFindings.map((f) => (
            <div key={f.id} className="rounded-8 border border-line p-10 bg-white flex flex-col gap-4">
              <div className="flex items-center justify-between gap-6">
                <span className="text-[12px] font-semibold text-ink">{f.clause}</span>
                <span
                  className={`px-6 py-0.5 rounded-full text-[10px] font-semibold ${
                    f.status === "compliant"
                      ? "bg-chip-green text-green"
                      : f.status === "deviation"
                        ? "bg-[var(--amber)]/10 text-amber"
                        : "bg-chip-pdf text-red"
                  }`}
                >
                  {f.status}
                </span>
              </div>
              <p className="text-[11.5px] text-meta m-0">{f.reason}</p>
              {f.redlineSuggestion && (
                <button
                  type="button"
                  onClick={() => setInsertedClause(f.redlineSuggestion!.insertText)}
                  className="self-start h-[24px] px-8 rounded-6 border border-line bg-card text-[11px] text-ink cursor-pointer"
                >
                  {f.redlineSuggestion.label}
                </button>
              )}
            </div>
          ))}

          {citeFindings.map((c) => (
            <div key={c.id} className="rounded-8 border border-line p-10 bg-white flex flex-col gap-4">
              <div className="flex items-center justify-between gap-6">
                <span className="text-[12px] font-semibold text-ink">{c.rawCitation}</span>
                <span
                  className={`px-6 py-0.5 rounded-full text-[10px] font-semibold ${
                    c.status === "verified"
                      ? "bg-chip-green text-green"
                      : c.status === "needs_review"
                        ? "bg-[var(--amber)]/10 text-amber"
                        : "bg-chip-pdf text-red"
                  }`}
                >
                  {c.status.replace("_", " ")}
                </span>
              </div>
              <p className="text-[11.5px] text-meta m-0">{c.reason}</p>
              {c.suggestedFix && (
                <button
                  type="button"
                  onClick={() => setClauseText((prev) => prev.replace(c.rawCitation, c.suggestedFix!.replacement))}
                  className="self-start h-[24px] px-8 rounded-6 border border-line bg-card text-[11px] text-ink cursor-pointer"
                >
                  {c.suggestedFix.label}
                </button>
              )}
            </div>
          ))}

          {extraMessages.map((m, i) => (
            <div
              key={i}
              className={`rounded-8 p-10 text-[12px] leading-[1.45] ${
                m.role === "user" ? "bg-fill text-ink font-medium" : "border border-line bg-white text-ink2"
              }`}
            >
              {m.text}
            </div>
          ))}
        </div>

        <div className="p-12 border-t border-line bg-card flex gap-6">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSend();
            }}
            placeholder="Ask Harvey about this draft…"
            className="flex-1 h-[32px] px-10 rounded-8 border border-line bg-white text-[12px] text-ink"
          />
          <button
            type="button"
            onClick={() => handleSend()}
            className="h-[32px] px-12 rounded-6 bg-ink text-white text-[12px] font-medium cursor-pointer"
          >
            Send
          </button>
        </div>
      </aside>
    </div>
  );
}
