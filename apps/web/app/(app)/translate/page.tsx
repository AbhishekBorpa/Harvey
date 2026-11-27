"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@harvey/ui";

type Translation = {
  id: string;
  source_language: string | null;
  target_language: string;
  provider: string;
  createdAt: string;
  sourceText: string | null;
  translatedText: string | null;
  translatedDocumentId: string | null;
};

const LANGUAGES = [
  { code: "DE", label: "German" },
  { code: "FR", label: "French" },
  { code: "ES", label: "Spanish" },
  { code: "IT", label: "Italian" },
  { code: "PT", label: "Portuguese" },
  { code: "NL", label: "Dutch" },
  { code: "JA", label: "Japanese" },
  { code: "ZH", label: "Chinese (Simplified)" },
];

export default function TranslatePage() {
  const [text, setText] = React.useState("");
  const [target, setTarget] = React.useState("DE");
  const [source, setSource] = React.useState("");
  const [result, setResult] = React.useState<string | null>(null);
  const [provider, setProvider] = React.useState<string | null>(null);
  const [translating, setTranslating] = React.useState(false);
  const [history, setHistory] = React.useState<Translation[]>([]);
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const loadHistory = React.useCallback(() => {
    fetch("/api/translation", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setHistory(d.translations ?? []))
      .catch(() => { /* history is non-critical */ });
  }, []);

  React.useEffect(() => { loadHistory(); }, [loadHistory]);

  const translate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setTranslating(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/translation/text", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, target_language: target, ...(source ? { source_language: source } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Translation failed");
      setResult(data.translated_text);
      setProvider(data.provider);
      setStatus(`Translated to ${LANGUAGES.find((l) => l.code === target)?.label ?? target} via ${data.provider}.`);
      loadHistory();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Translation failed");
    } finally {
      setTranslating(false);
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[40px_40px_48px]">
      <header className="pb-20 border-b border-line">
        <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Translate</h1>
        <p className="mt-8 text-[13.5px] text-meta max-w-[760px]">
          Translate pasted text from any matter. To translate an uploaded file with its extracted text, open the document in the Vault and choose <span className="text-ink font-medium">Translate document</span>.
        </p>
      </header>

      {error && <div role="alert" className="mt-16 p-12 rounded-8 border border-red bg-card text-[12.5px] text-red flex items-center justify-between"><span>{error}</span><button type="button" onClick={() => setError(null)} className="underline text-[11px]">Dismiss</button></div>}
      {status && <div role="status" className="mt-16 p-12 rounded-8 border border-line bg-fill text-[12.5px] text-meta flex items-center justify-between"><span>{status}</span><button type="button" onClick={() => setStatus(null)} className="underline text-[11px]">Dismiss</button></div>}

      <div className="mt-24 grid grid-cols-1 lg:grid-cols-2 gap-20">
        <section className="rounded-10 border border-line bg-white p-[20px_22px]">
          <h2 className="m-0 mb-16 text-[14px] font-semibold text-ink">Translate text</h2>
          <form onSubmit={translate} className="flex flex-col gap-14 text-[13px]">
            <div className="flex gap-10">
              <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink flex-1">
                Source language (optional)
                <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Auto-detect" className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none focus:border-input-focus-border" />
              </label>
              <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink flex-1">
                Target language
                <select value={target} onChange={(e) => setTarget(e.target.value)} className="h-[34px] rounded-6 border border-line px-10 text-[13px] text-ink outline-none bg-white">
                  {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-6 text-[12.5px] font-medium text-ink">
              Text to translate
              <textarea required value={text} onChange={(e) => setText(e.target.value)} rows={10} placeholder="Paste text from a matter, contract, or email…" className="rounded-6 border border-line px-10 py-[10px] text-[13px] text-ink outline-none focus:border-input-focus-border resize-vertical leading-[1.5]" />
            </label>
            <div><Button variant="dark" size="sm" type="submit" disabled={translating || !text.trim()}>{translating ? "Translating…" : "Translate"}</Button></div>
          </form>

          {result !== null && (
            <div className="mt-16 p-14 rounded-8 border border-line bg-fill">
              <p className="m-0 mb-8 text-[12.5px] font-semibold text-ink">Translation</p>
              <p className="m-0 whitespace-pre-wrap text-[13px] leading-[1.5] text-ink">{result}</p>
              <p className="m-0 mt-10 text-[11px] text-meta">Provider: {provider}</p>
            </div>
          )}
        </section>

        <section className="rounded-10 border border-line bg-white p-[20px_22px]">
          <h2 className="m-0 mb-16 text-[14px] font-semibold text-ink">Recent translations ({history.length})</h2>
          {history.length === 0 ? (
            <p className="text-[12.5px] text-meta">No translations yet.</p>
          ) : (
            <div className="flex flex-col gap-8 max-h-[520px] overflow-y-auto">
              {history.map((t) => (
                <div key={t.id} className="p-[12px_14px] rounded-8 border border-line bg-card text-[12.5px]">
                  <div className="flex items-center justify-between gap-8">
                    <span className="text-ink font-medium">{t.target_language}{t.source_language ? ` ← ${t.source_language}` : ""}</span>
                    <span className="text-[11px] text-meta">{t.provider}</span>
                  </div>
                  {t.sourceText && <p className="m-0 mt-6 text-[11.5px] text-meta truncate">{t.sourceText}</p>}
                  {t.translatedText && <p className="m-0 mt-2 truncate">{t.translatedText}</p>}
                  {t.translatedDocumentId && (
                    <Link href={`/documents/${t.translatedDocumentId}`} className="mt-6 inline-block text-[11.5px] text-blue hover:underline">Open translated document →</Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
