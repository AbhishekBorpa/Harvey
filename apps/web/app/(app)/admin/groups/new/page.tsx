"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@harvey/ui";

export default function AdminGroupsNewPage() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [source, setSource] = React.useState<"local" | "scim">("local");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const create = async () => {
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/groups", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), source }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to create group");
      router.push("/admin/groups");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create group");
      setSubmitting(false);
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            New group
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Create a new access group for this workspace.
          </p>
        </div>
      </div>

      <div className="mt-34 max-w-[480px]">
        <div className="field mb-18">
          <label htmlFor="name" className="block text-[12px] font-medium text-ink2 mb-6">Group name</label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. M&A group"
            className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none"
          />
        </div>

        <div className="field mb-18">
          <label className="block text-[12px] font-medium text-ink2 mb-6">Source</label>
          <div className="flex gap-12">
            <label className="flex items-center gap-6 cursor-pointer">
              <input type="radio" name="source" checked={source === "local"} onChange={() => setSource("local")} className="w-[14px] h-[14px] text-[#4E7D68]" />
              <span className="text-[12.5px] text-ink2">Local (create in Harvey)</span>
            </label>
            <label className="flex items-center gap-6 cursor-pointer">
              <input type="radio" name="source" checked={source === "scim"} onChange={() => setSource("scim")} className="w-[14px] h-[14px] text-ink2" />
              <span className="text-[12.5px] text-ink2">SCIM (synced from IdP)</span>
            </label>
          </div>
        </div>
        {error && <p className="mt-12 text-[12.5px] text-red">{error}</p>}

        <div className="mt-24 border-t border-[#F3F2F0] pt-16">
          <p className="text-[11.5px] text-faint">
            Groups control document access. Members can see all matters shared with the group.
          </p>
        </div>

        <div className="flex items-center justify-between mt-24">
          <Button variant="ghost" size="md" className="w-[120px]" onClick={() => router.push("/admin/groups")}>
            Cancel
          </Button>
          <Button variant="dark" size="md" className="w-[120px]" disabled={!name || submitting} onClick={create}>
            {submitting ? "Creating…" : "Create group"}
          </Button>
        </div>
      </div>
    </main>
  );
}
