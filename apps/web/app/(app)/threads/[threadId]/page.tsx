"use client";

import * as React from "react";
import { readSse } from "@/lib/sse";

type Msg = { role: "user" | "assistant"; content: string; citations?: any[] };
type Citation = { index: number; document_id: string; document_name?: string; page: number; snippet: string };

export default function ChatPage({ params }: { params: Promise<{ threadId: string }> }) {
  const resolved = React.use(params);
  const threadId = resolved.threadId;
  const [messages, setMessages] = React.useState<Msg[]>([]);
  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const [current, setCurrent] = React.useState("");
  const [currentCitations, setCurrentCitations] = React.useState<Citation[]>([]);

  React.useEffect(() => {
    fetch(`/api/threads/${threadId}`, { credentials: "include" })
      .then(async (r) => {
        const d = await r.json();
        if (r.ok) setMessages(d.messages ?? []);
      })
      .catch(() => {});
  }, [threadId]);

  const send = async () => {
    if (!input.trim() || streaming) return;
    const text = input.trim();
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setStreaming(true);
    setCurrent("");
    setCurrentCitations([]);

    // post message
    await fetch(`/api/threads/${threadId}/messages`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text }),
    });

    // stream
    const res = await fetch(`/api/threads/${threadId}/stream`, { credentials: "include" });
    let acc = "";
    for await (const ev of readSse(res)) {
      if (ev.event === "token") {
        const t = (ev.data as any).text ?? "";
        acc += t;
        setCurrent(acc);
      } else if (ev.event === "citation") {
        setCurrentCitations((citations) => [...citations, ev.data as Citation]);
      } else if (ev.event === "error") {
        setMessages((m) => [...m, { role: "assistant", content: "The model request failed. Please try again." }]);
        setCurrent("");
      } else if (ev.event === "done") {
        const done = ev.data as { answer?: string; citations?: Citation[] };
        setMessages((m) => [...m, {
          role: "assistant",
          content: done.answer || acc || "No factual answer was generated.",
          citations: done.citations ?? currentCitations,
        }]);
        setCurrent("");
        setCurrentCitations([]);
      }
    }
    setStreaming(false);
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col h-screen">
      <div className="flex-1 min-h-0 overflow-y-auto p-6">
        <div className="max-w-[780px] mx-auto space-y-4">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-10 px-4 py-3 text-[13.5px] ${m.role === "user" ? "bg-fill text-ink" : "bg-white border border-line text-ink2"}`}>
                <p className="m-0">{m.content}</p>
                {m.role === "assistant" && m.citations?.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {m.citations.map((citation: Citation) => (
                      <a
                        key={`${citation.document_id}-${citation.page}-${citation.index}`}
                        href={`/documents/${citation.document_id}?page=${citation.page}`}
                        className="rounded-6 border border-line bg-card px-2 py-1 text-[11.5px] text-ink no-underline hover:bg-fill"
                        title={citation.snippet}
                      >
                        [{citation.index}] {citation.document_name ?? "Source"}, p. {citation.page}
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
          {streaming && current && (
            <div className="flex justify-start">
              <div className="max-w-[80%] rounded-10 px-4 py-3 text-[13.5px] bg-white border border-line text-ink2">{current}</div>
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-line p-4">
        <div className="max-w-[780px] mx-auto flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Ask a question…"
            className="flex-1 h-[40px] px-3 border border-line rounded-8 text-[13.5px]"
          />
          <button onClick={send} disabled={streaming} className="h-[40px] px-4 bg-ink text-white rounded-6 text-[13.5px] font-medium disabled:opacity-50">Send</button>
        </div>
      </div>
    </main>
  );
}