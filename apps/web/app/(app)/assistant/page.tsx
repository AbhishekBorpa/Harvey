"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

export default function AssistantPage() {
  const router = useRouter();
  const [input, setInput] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  const start = async () => {
    if (!input.trim() || creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/threads", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: input.trim().slice(0, 60) }),
      });
      const data = await res.json();
      if (res.ok && data.thread?.id) {
        // post the first message
        await fetch(`/api/threads/${data.thread.id}/messages`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: input.trim() }),
        });
        router.push(`/threads/${data.thread.id}`);
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col items-center justify-center p-[48px_47px_40px_32px]">
      <h1 className="text-[26.5px] font-semibold tracking-[-0.022em] text-ink">Assistant</h1>
      <p className="mt-8 text-[13.5px] text-meta">Ask a question about your firm's documents.</p>
      <div className="mt-10 flex gap-2 w-full max-w-[640px]">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); start(); } }}
          placeholder="Ask anything…"
          className="flex-1 h-[44px] px-4 border border-line rounded-8 text-[13.5px]"
        />
        <button onClick={start} disabled={creating} className="h-[44px] px-6 bg-ink text-white rounded-6 text-[13.5px] font-medium disabled:opacity-50">
          {creating ? "Starting…" : "Ask"}
        </button>
      </div>
    </main>
  );
}