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
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-12 text-[12px] text-meta py-[7px] border-t border-[#F3F2F0] first:border-t-0">
      <span>{label}</span>
      <b className="text-ink font-medium text-right truncate">{value}</b>
    </div>
  );
}