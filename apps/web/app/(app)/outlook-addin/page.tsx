"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@harvey/ui";
import { detectOfficeHost } from "@/lib/office-bridge";

type MatterOption = { id: string; name: string; client: string };

type SummarizeResult = {
  summary: string;
  actionItems: string[];
  risksAndDeadlines: string[];
  matterContext: { id: string; name: string; client: string; documentCount: number; topDocuments: string[] } | null;
  suggestedReply: string;
};

type MeetingPrepResult = {
  brief: string;
  keyIssues: string[];
  talkingPoints: string[];
  openQuestions: string[];
  referencedDocuments: Array<{ id: string; name: string; status: string }>;
};

const SAMPLE_THREADS = [
  {
    label: "Vendor MSA Redline",
    subject: "Re: Acme Cloud MSA — Liability Cap & 30-Day Termination Notice",
    sender: "counsel@acmecloud.com",
    recipients: "deal-team@firm.com",
    body: "Hi team,\n\nPlease confirm by Friday EOD whether your client accepts the revised 12-month fee liability cap in Section 12.4 and the 30-day convenience termination notice. Also note that auto-renewal remains at 60 days prior notice unless we hear back before closing.\n\nBest,\nAcme Legal",
    meetingTitle: "Acme Cloud MSA Final Commercial Turn",
    attendees: "counsel@acmecloud.com, partner@firm.com, gc@client.com",
    agenda: "1. Liability cap in Section 12.4\n2. 30-day vs 60-day termination notice\n3. GDPR DPA sign-off before Friday closing",
  },
  {
    label: "Board Consent & Closing",
    subject: "Urgent: Series B Closing Checklist & Officer Certificate",
    sender: "gc@novabio.io",
    recipients: "corporate@firm.com",
    body: "Please review the attached draft officer certificate and confirm whether dual partner approval is required for the $350,000 IP escrow holdback. We need signature pages released by 4:00 PM Monday.",
    meetingTitle: "Series B Closing Readiness Call",
    attendees: "gc@novabio.io, associate@firm.com",
    agenda: "Confirm officer certificate, IP escrow holdback, and Monday 4:00 PM closing deadline.",
  },
];

export default function OutlookAddInPage() {
  const [tab, setTab] = React.useState<"summarize" | "meeting" | "vault">("summarize");
  const [matters, setMatters] = React.useState<MatterOption[]>([]);
  const [matterId, setMatterId] = React.useState("");

  const [subject, setSubject] = React.useState(SAMPLE_THREADS[0].subject);
  const [sender, setSender] = React.useState(SAMPLE_THREADS[0].sender);
  const [recipients, setRecipients] = React.useState(SAMPLE_THREADS[0].recipients);
  const [body, setBody] = React.useState(SAMPLE_THREADS[0].body);

  const [meetingTitle, setMeetingTitle] = React.useState(SAMPLE_THREADS[0].meetingTitle);
  const [attendees, setAttendees] = React.useState(SAMPLE_THREADS[0].attendees);
  const [agenda, setAgenda] = React.useState(SAMPLE_THREADS[0].agenda);

  const [replyDraft, setReplyDraft] = React.useState("");
  const [summaryResult, setSummaryResult] = React.useState<SummarizeResult | null>(null);
  const [prepResult, setPrepResult] = React.useState<MeetingPrepResult | null>(null);
  const [savedDoc, setSavedDoc] = React.useState<{ id: string; name: string; matterId: string } | null>(null);

  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/matters", { credentials: "include" })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok && Array.isArray(data.matters)) {
          setMatters(data.matters);
          if (data.matters.length > 0) setMatterId(data.matters[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const loadSample = (idx: number) => {
    const s = SAMPLE_THREADS[idx];
    if (!s) return;
    setSubject(s.subject);
    setSender(s.sender);
    setRecipients(s.recipients);
    setBody(s.body);
    setMeetingTitle(s.meetingTitle);
    setAttendees(s.attendees);
    setAgenda(s.agenda);
    setSummaryResult(null);
    setPrepResult(null);
    setSavedDoc(null);
    setError(null);
  };

  const runSummarize = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/outlook/summarize", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          sender,
          recipients,
          body,
          matterId: matterId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not summarize email thread.");
      setSummaryResult(data as SummarizeResult);
      setReplyDraft((data as SummarizeResult).suggestedReply);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not summarize email thread.");
    } finally {
      setBusy(false);
    }
  };

  const runMeetingPrep = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/outlook/meeting-prep", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingTitle,
          attendees: attendees.split(",").map((a) => a.trim()).filter(Boolean),
          agenda,
          matterId: matterId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not generate meeting prep.");
      setPrepResult(data as MeetingPrepResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate meeting prep.");
    } finally {
      setBusy(false);
    }
  };

  const saveToVault = async (mode: "email" | "reply_draft") => {
    if (!matterId) {
      setError("Select a Matter before saving to Vault.");
      return;
    }
    setBusy(true);
    setError(null);
    setSavedDoc(null);
    try {
      const res = await fetch("/api/outlook/save-to-vault", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          matterId,
          subject,
          sender,
          recipients,
          body,
          mode,
          replyBody: mode === "reply_draft" ? replyDraft || body : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Could not save to Vault.");
      setSavedDoc(data.document);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save to Vault.");
    } finally {
      setBusy(false);
    }
  };

  const copyReply = async () => {
    if (!replyDraft) return;
    try {
      await navigator.clipboard.writeText(replyDraft);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in non-HTTPS contexts
    }
  };

  return (
    <main className="main flex-1 min-w-0 p-32 max-w-[1220px]">
      <div className="head flex flex-wrap items-end justify-between gap-12 mb-20">
        <div>
          <h1 className="text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink m-0">
            Outlook Add-in
          </h1>
          <p className="text-[13.5px] text-meta m-0 mt-4">
            Summarize email threads, prepare matter-grounded meeting briefs, and file correspondence to Vault.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <span className="h-[30px] px-10 rounded-6 border border-line bg-fill text-[11.5px] text-meta inline-flex items-center">
            Host: {detectOfficeHost().host}
          </span>
          <a
            href="/office/outlook-addin-manifest.xml"
            download="harvey-outlook-addin-manifest.xml"
            className="h-[30px] px-10 rounded-6 border border-line bg-white text-[12px] font-medium text-blue hover:bg-hover-ghost-bg inline-flex items-center"
          >
            Manifest XML
          </a>
          {SAMPLE_THREADS.map((s, idx) => (
            <button
              key={s.label}
              type="button"
              onClick={() => loadSample(idx)}
              className="h-[30px] px-10 rounded-6 border border-line bg-white text-[12px] font-medium text-ink2 hover:bg-hover-ghost-bg hover:border-hover-ghost-border cursor-pointer"
            >
              Sample: {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="cols flex gap-20 items-start">
        {/* Left: Email / Meeting Context */}
        <section className="left flex-1 min-w-0 border border-line rounded-10 bg-white p-16 flex flex-col gap-12">
          <div className="flex flex-wrap items-center justify-between gap-8 border-b border-line pb-10">
            <span className="text-[12.5px] font-semibold text-ink">
              {tab === "meeting" ? "Calendar Meeting Context" : "Selected Email Thread"}
            </span>
            <select
              aria-label="Target Matter"
              value={matterId}
              onChange={(e) => setMatterId(e.target.value)}
              className="h-[30px] px-10 rounded-8 border border-line bg-white text-[12px] text-ink outline-none max-w-[260px]"
            >
              <option value="">No matter linked (general)</option>
              {matters.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.client})
                </option>
              ))}
            </select>
          </div>

          {tab === "meeting" ? (
            <div className="flex flex-col gap-10">
              <div>
                <label className="block text-[11.5px] font-medium text-meta mb-4">Meeting title</label>
                <input
                  type="text"
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                  className="w-full h-[34px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-meta mb-4">Attendees (comma-separated)</label>
                <input
                  type="text"
                  value={attendees}
                  onChange={(e) => setAttendees(e.target.value)}
                  className="w-full h-[34px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-meta mb-4">Agenda &amp; notes</label>
                <textarea
                  rows={8}
                  value={agenda}
                  onChange={(e) => setAgenda(e.target.value)}
                  className="w-full p-10 rounded-8 border border-line bg-white text-[12.5px] text-ink leading-[1.5] outline-none resize-y"
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-10">
              <div>
                <label className="block text-[11.5px] font-medium text-meta mb-4">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full h-[34px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                <div>
                  <label className="block text-[11.5px] font-medium text-meta mb-4">From</label>
                  <input
                    type="text"
                    value={sender}
                    onChange={(e) => setSender(e.target.value)}
                    className="w-full h-[34px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-meta mb-4">To</label>
                  <input
                    type="text"
                    value={recipients}
                    onChange={(e) => setRecipients(e.target.value)}
                    className="w-full h-[34px] px-10 rounded-8 border border-line bg-white text-[12.5px] text-ink outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-meta mb-4">Email thread body</label>
                <textarea
                  rows={9}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full p-10 rounded-8 border border-line bg-white text-[12.5px] text-ink leading-[1.55] outline-none resize-y"
                />
              </div>
            </div>
          )}
        </section>

        {/* Right: Harvey Outlook Companion Rail */}
        <aside className="right w-[400px] shrink-0 border border-line rounded-10 bg-card p-16 flex flex-col gap-12">
          <div className="flex items-center gap-4 p-4 rounded-8 bg-fill border border-line">
            <button
              type="button"
              onClick={() => setTab("summarize")}
              className={`flex-1 h-[28px] rounded-6 text-[12px] font-medium cursor-pointer transition-colors ${
                tab === "summarize" ? "bg-white text-ink border border-line" : "text-meta hover:text-ink"
              }`}
            >
              Summarize
            </button>
            <button
              type="button"
              onClick={() => setTab("meeting")}
              className={`flex-1 h-[28px] rounded-6 text-[12px] font-medium cursor-pointer transition-colors ${
                tab === "meeting" ? "bg-white text-ink border border-line" : "text-meta hover:text-ink"
              }`}
            >
              Meeting Prep
            </button>
            <button
              type="button"
              onClick={() => setTab("vault")}
              className={`flex-1 h-[28px] rounded-6 text-[12px] font-medium cursor-pointer transition-colors ${
                tab === "vault" ? "bg-white text-ink border border-line" : "text-meta hover:text-ink"
              }`}
            >
              Save to Vault
            </button>
          </div>

          {error && (
            <div className="p-10 rounded-8 border border-[var(--red)]/40 bg-chip-pdf text-[12px] text-red">
              {error}
            </div>
          )}

          {tab === "summarize" && (
            <div className="flex flex-col gap-12">
              <Button variant="dark" size="md" onClick={() => void runSummarize()} disabled={busy || !subject.trim() || !body.trim()}>
                {busy ? "Analyzing thread…" : "Summarize thread & draft reply"}
              </Button>

              {!summaryResult && !busy && (
                <p className="text-[12.5px] text-meta m-0">
                  Extract action items, deadlines, and a matter-aware reply draft from the selected email thread.
                </p>
              )}

              {summaryResult && (
                <div className="flex flex-col gap-12">
                  <div className="rounded-8 border border-line bg-white p-12">
                    <div className="text-[11.5px] font-semibold text-ink mb-4">Executive Summary</div>
                    <p className="text-[12.5px] text-ink2 leading-[1.5] m-0">{summaryResult.summary}</p>
                    {summaryResult.matterContext && (
                      <div className="mt-8 pt-8 border-t border-divider-kv text-[11.5px] text-meta">
                        Grounded in <b className="text-ink font-medium">{summaryResult.matterContext.name}</b> ({summaryResult.matterContext.documentCount} files)
                      </div>
                    )}
                  </div>

                  {summaryResult.risksAndDeadlines.length > 0 && (
                    <div className="rounded-8 border border-line bg-white p-12">
                      <div className="text-[11.5px] font-semibold text-amber mb-6">Risks &amp; Deadlines</div>
                      <ul className="m-0 pl-16 space-y-4 text-[12px] text-ink2">
                        {summaryResult.risksAndDeadlines.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {summaryResult.actionItems.length > 0 && (
                    <div className="rounded-8 border border-line bg-white p-12">
                      <div className="text-[11.5px] font-semibold text-ink mb-6">Action Items</div>
                      <ul className="m-0 pl-16 space-y-4 text-[12px] text-ink2">
                        {summaryResult.actionItems.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="rounded-8 border border-line bg-white p-12 flex flex-col gap-8">
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] font-semibold text-ink">Suggested Reply</span>
                      <button
                        type="button"
                        onClick={() => void copyReply()}
                        className="text-[11.5px] font-medium text-blue hover:underline cursor-pointer"
                      >
                        {copied ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <textarea
                      rows={5}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      className="w-full p-8 rounded-6 border border-line bg-card text-[12px] text-ink leading-[1.5] outline-none resize-y"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "meeting" && (
            <div className="flex flex-col gap-12">
              <Button variant="dark" size="md" onClick={() => void runMeetingPrep()} disabled={busy || !meetingTitle.trim()}>
                {busy ? "Preparing brief…" : "Generate meeting prep brief"}
              </Button>

              {!prepResult && !busy && (
                <p className="text-[12.5px] text-meta m-0">
                  Build a pre-call brief with key issues, talking points, and referenced Vault files for this meeting.
                </p>
              )}

              {prepResult && (
                <div className="flex flex-col gap-12">
                  <div className="rounded-8 border border-line bg-white p-12">
                    <div className="text-[11.5px] font-semibold text-ink mb-4">Meeting Brief</div>
                    <p className="text-[12.5px] text-ink2 leading-[1.5] m-0">{prepResult.brief}</p>
                  </div>

                  <div className="rounded-8 border border-line bg-white p-12">
                    <div className="text-[11.5px] font-semibold text-ink mb-6">Key Issues</div>
                    <ul className="m-0 pl-16 space-y-4 text-[12px] text-ink2">
                      {prepResult.keyIssues.map((issue, i) => (
                        <li key={i}>{issue}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-8 border border-line bg-white p-12">
                    <div className="text-[11.5px] font-semibold text-ink mb-6">Talking Points</div>
                    <ul className="m-0 pl-16 space-y-4 text-[12px] text-ink2">
                      {prepResult.talkingPoints.map((tp, i) => (
                        <li key={i}>{tp}</li>
                      ))}
                    </ul>
                  </div>

                  {prepResult.referencedDocuments.length > 0 && (
                    <div className="rounded-8 border border-line bg-white p-12">
                      <div className="text-[11.5px] font-semibold text-ink mb-6">Referenced Matter Documents</div>
                      <ul className="m-0 pl-16 space-y-4 text-[12px] text-ink2">
                        {prepResult.referencedDocuments.map((d) => (
                          <li key={d.id}>{d.name}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === "vault" && (
            <div className="flex flex-col gap-12">
              <p className="text-[12.5px] text-meta m-0">
                File the email thread or your drafted reply directly into the selected Matter&apos;s Vault under <code className="text-ink">/Correspondence</code>.
              </p>
              <Button variant="dark" size="md" onClick={() => void saveToVault("email")} disabled={busy || !matterId}>
                {busy ? "Saving…" : "Save email thread to Vault"}
              </Button>
              <Button
                variant="ghost"
                size="md"
                onClick={() => void saveToVault("reply_draft")}
                disabled={busy || !matterId}
                className="border border-line bg-white hover:bg-hover-ghost-bg"
              >
                Save reply draft to Vault
              </Button>

              {savedDoc && (
                <div className="rounded-8 border border-green-pill-border bg-green-pill-bg p-12 flex flex-col gap-6">
                  <span className="text-[12px] font-semibold text-green">Saved to Vault</span>
                  <span className="text-[12px] text-ink">{savedDoc.name}</span>
                  <Link href={`/vault/matters/${savedDoc.matterId}`} className="text-[12px] font-medium text-blue hover:underline">
                    Open matter in Vault →
                  </Link>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
