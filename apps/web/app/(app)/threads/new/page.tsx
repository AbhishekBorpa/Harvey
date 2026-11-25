"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@harvey/ui";
import Link from "next/link";
import { useMatters } from "@/lib/use-matters";

export default function ThreadNewPage() {
  const router = useRouter();
  const { matters } = useMatters();
  const [title, setTitle] = React.useState("");
  const [matterId, setMatterId] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const start = async () => {
    if (!title.trim() || !message.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/threads", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ title: title.trim(), matter_id: matterId || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to create thread");
      const threadId = data.thread?.id;
      if (!threadId) throw new Error("No thread was created");
      await fetch(`/api/threads/${threadId}/messages`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ content: message.trim() }),
      });
      router.push(`/threads/${threadId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create thread");
      setSubmitting(false);
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            New thread
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Start a new conversation about your documents.
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <Link href="/threads">
            <Button variant="ghost" size="md" className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-[#FCFCFB] hover:border-[#E2E1DE]">
              Back to threads
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-34 max-w-[620px]">
        <div className="field mb-18">
          <label htmlFor="title" className="block text-[12px] font-medium text-ink2 mb-6">Thread title</label>
          <input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none"
            placeholder="e.g. Termination provisions"
          />
        </div>

        <div className="field mb-18">
          <label htmlFor="matter" className="block text-[12px] font-medium text-ink2 mb-6">Matter</label>
          <select id="matter" value={matterId} onChange={(e) => setMatterId(e.target.value)} className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none appearance-none">
            <option value="">No specific matter</option>
            {matters.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>

        <div className="field mb-18">
          <label htmlFor="message" className="block text-[12px] font-medium text-ink2 mb-6">Message</label>
          <textarea
            id="message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none p-[10px_11px] leading-[1.62] resize-vertical min-h-[120px]"
            placeholder="Ask your question about the documents in this matter..."
          />
        </div>
        {error && <p className="mt-12 text-[12.5px] text-red">{error}</p>}

        <div className="flex items-center justify-between mt-24">
          <Link href="/threads">
            <Button variant="ghost" size="md" className="w-[120px]">
              Cancel
            </Button>
          </Link>
          <Button variant="dark" size="md" className="w-[120px]" disabled={!title.trim() || !message.trim() || submitting} onClick={start}>
            {submitting ? "Starting…" : "Start thread"}
          </Button>
        </div>
      </div>
    </main>
  );
}
