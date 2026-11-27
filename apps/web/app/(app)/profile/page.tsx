"use client";

import * as React from "react";
import { useMe } from "@/lib/use-me";

const ROLE_LABEL: Record<string, string> = {
  owner: "Workspace owner",
  admin: "Firm admin",
  member: "Member",
  guest: "Guest",
};

export default function ProfilePage() {
  const me = useMe();
  const [name, setName] = React.useState("");
  const [editing, setEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (me?.name) setName(me.name);
  }, [me?.name]);

  const initials = (name || me?.name || "?")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!res.ok) throw new Error("Save failed");
      setEditing(false);
    } catch {
      setError("Could not save your name. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Profile</h1>
      <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
        Your identity and access in this workspace.
      </p>

      <div className="mt-24 grid grid-cols-1 gap-16 max-w-[760px]">
        <section className="border border-line rounded-10 overflow-hidden">
          <div className="flex items-center gap-14 p-[16px]">
            <div className="flex h-[40px] w-[40px] items-center justify-center rounded-full bg-fill text-[13px] font-semibold text-ink">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              {editing ? (
                <form onSubmit={save} className="flex items-center gap-8">
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={saving}
                    className="h-30 px-8 border border-line rounded-6 text-[13px] text-ink focus:outline-none focus:border-ink"
                  />
                  <button type="submit" disabled={saving} className="h-30 px-10 rounded-6 bg-ink text-white text-[12px] font-medium disabled:opacity-50">
                    {saving ? "Saving…" : "Save"}
                  </button>
                  <button type="button" onClick={() => { setEditing(false); setName(me?.name ?? ""); }} className="h-30 px-10 rounded-6 border border-line bg-white text-ink2 text-[12px]">
                    Cancel
                  </button>
                </form>
              ) : (
                <button
                  onClick={() => setEditing(true)}
                  className="text-[13.5px] font-semibold text-ink hover:underline underline-offset-2"
                >
                  {me?.name ?? "—"}
                </button>
              )}
              <div className="text-[11.5px] text-meta">{me?.email ?? "—"}</div>
              {error && <div className="mt-6 text-[11.5px] text-red">{error}</div>}
            </div>
          </div>
          <div className="border-t border-line p-[15px_16px]">
            <Row label="Role" value={ROLE_LABEL[me?.role ?? ""] ?? me?.role ?? "—"} />
            <Row label="Workspace" value={me?.workspaceName ?? "—"} />
            <Row label="Region" value={me?.region ?? "—"} />
            <Row label="User ID" value={me?.userId ?? "—"} />
          </div>
        </section>

        <section className="border border-line rounded-10 overflow-hidden">
          <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Security</h2>
          <div className="p-[15px_16px]">
            <Row label="Sign-in" value="SSO / stub identity" />
            <Row label="MFA" value="Managed by your firm" />
            <Row label="Session" value="Active" />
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