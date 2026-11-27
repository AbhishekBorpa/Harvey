"use client";

import * as React from "react";
import { useMe } from "@/lib/use-me";

type SettingsData = {
  name: string;
  region: string;
  workspaceId: string;
  defaults: {
    answerLanguage: string;
    citationStyle: string;
    auditRetention: string;
    documentRetention: string;
  };
};

export default function SettingsPage() {
  const me = useMe();
  const [settings, setSettings] = React.useState<SettingsData | null>(null);
  const [name, setName] = React.useState("");
  const [region, setRegion] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);
  const [memories, setMemories] = React.useState<Array<{ id: string; category: string; content: string; enabled: boolean }>>([]);
  const [memoryCategory, setMemoryCategory] = React.useState("drafting");
  const [memoryContent, setMemoryContent] = React.useState("");
  const [memoryBusy, setMemoryBusy] = React.useState(false);

  const loadMemories = React.useCallback(() => {
    fetch("/api/memory", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.memories)) setMemories(d.memories);
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    loadMemories();
  }, [loadMemories]);

  const addMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memoryContent.trim() || memoryBusy) return;
    setMemoryBusy(true);
    try {
      const res = await fetch("/api/memory", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ category: memoryCategory, content: memoryContent.trim() }),
      });
      if (res.ok) {
        setMemoryContent("");
        loadMemories();
      }
    } finally {
      setMemoryBusy(false);
    }
  };

  const toggleMemory = async (id: string, enabled: boolean) => {
    setMemories((prev) => prev.map((m) => (m.id === id ? { ...m, enabled: !enabled } : m)));
    await fetch(`/api/memory/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !enabled }),
    }).catch(() => {});
  };

  const deleteMemory = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    await fetch(`/api/memory/${id}`, { method: "DELETE", credentials: "include" }).catch(() => {});
  };

  React.useEffect(() => {
    fetch("/api/workspace-owner/settings", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setSettings(d);
        setName(d.name);
        setRegion(d.region);
      })
      .catch(() => {});
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/workspace-owner/settings", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, region }),
      });
      if (!res.ok) throw new Error("Save failed");
      const d = await res.json();
      setSettings((s) => (s ? { ...s, name: d.name, region: d.region } : s));
      setSaved(true);
    } catch {
      setError("Could not save settings. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const readOnly = me?.role !== "owner";

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Settings</h1>
      <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
        Workspace configuration and defaults. Changes here apply to everyone.
      </p>

      <div className="mt-24 grid grid-cols-1 gap-16 max-w-[760px]">
        <section className="border border-line rounded-10 overflow-hidden">
          <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">General</h2>
          <form onSubmit={save} className="p-[15px_16px]">
            <label className="flex flex-col gap-6 text-[12px] text-meta mb-12">
              Workspace name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={readOnly || saving}
                className="h-32 px-10 border border-line rounded-8 text-[12.5px] text-ink focus:outline-none focus:border-ink disabled:opacity-60"
              />
            </label>
            <label className="flex flex-col gap-6 text-[12px] text-meta">
              Region
              <input
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                disabled={readOnly || saving}
                className="h-32 px-10 border border-line rounded-8 text-[12.5px] text-ink focus:outline-none focus:border-ink disabled:opacity-60"
              />
            </label>
            <div className="flex items-center gap-12 mt-14">
              {!readOnly && (
                <button
                  type="submit"
                  disabled={saving || !name.trim() || !region.trim()}
                  className="h-[30px] px-12 rounded-6 bg-ink text-white text-[12.5px] font-medium hover:bg-hover-dark disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              )}
              {saved && <span className="text-[11.5px] text-green">Saved</span>}
              {error && <span className="text-[11.5px] text-red">{error}</span>}
            </div>
          </form>
        </section>

        <section className="border border-line rounded-10 overflow-hidden">
          <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Defaults</h2>
          <div className="p-[15px_16px]">
            <Row label="Workspace ID" value={settings?.workspaceId ?? "—"} />
            <Row label="Answer language" value={settings?.defaults.answerLanguage ?? "English"} />
            <Row label="Citation style" value={settings?.defaults.citationStyle ?? "Document · version · page"} />
            <Row label="Audit retention" value={settings?.defaults.auditRetention ?? "7 years"} />
            <Row label="Document retention" value={settings?.defaults.documentRetention ?? "7 years"} />
          </div>
        </section>

        <section className="border border-line rounded-10 overflow-hidden mt-20">
          <div className="px-16 py-[13px] border-b border-line bg-card flex items-center justify-between">
            <div>
              <h2 className="m-0 text-[12.5px] font-semibold">Harvey Memory</h2>
              <p className="m-0 mt-2 text-[11.5px] text-meta">
                Personal drafting, jurisdiction, and citation preferences applied across Assistant and Agents. Never used for model training.
              </p>
            </div>
          </div>
          <div className="p-16 space-y-12">
            <form onSubmit={addMemory} className="flex gap-8">
              <select
                value={memoryCategory}
                onChange={(e) => setMemoryCategory(e.target.value)}
                aria-label="Memory category"
                className="h-32 px-8 border border-line rounded-6 bg-fill text-[12px] text-ink"
              >
                <option value="drafting">Drafting</option>
                <option value="jurisdiction">Jurisdiction</option>
                <option value="citation">Citation</option>
                <option value="terminology">Terminology</option>
                <option value="formatting">Formatting</option>
              </select>
              <input
                value={memoryContent}
                onChange={(e) => setMemoryContent(e.target.value)}
                placeholder="e.g. Always cite Delaware General Corporation Law sections and use British spelling"
                className="flex-1 h-32 px-10 border border-line rounded-6 bg-white text-[12.5px] text-ink"
              />
              <button
                type="submit"
                disabled={memoryBusy || !memoryContent.trim()}
                className="h-32 px-12 rounded-6 bg-ink text-white text-[12px] font-medium hover:bg-hover-dark disabled:opacity-50"
              >
                {memoryBusy ? "Saving…" : "Add memory"}
              </button>
            </form>

            {memories.length === 0 ? (
              <p className="text-[12px] text-meta m-0">No personal memories saved yet.</p>
            ) : (
              <div className="divide-y divide-line border border-line rounded-8">
                {memories.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-12 px-12 py-10 text-[12.5px]">
                    <div className="min-w-0 flex-1">
                      <span className="inline-block mr-8 px-6 py-1 rounded-4 bg-fill text-[10.5px] uppercase text-meta">
                        {m.category}
                      </span>
                      <span className={m.enabled ? "text-ink" : "text-meta line-through"}>{m.content}</span>
                    </div>
                    <div className="flex items-center gap-8 shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleMemory(m.id, m.enabled)}
                        className="text-[11.5px] text-meta hover:text-ink"
                      >
                        {m.enabled ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteMemory(m.id)}
                        className="text-[11.5px] text-red hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-12 text-[12px] text-meta py-[7px] border-t border-divider-kv first:border-t-0">
      <span>{label}</span>
      <b className="text-ink font-medium text-right truncate">{value}</b>
    </div>
  );
}