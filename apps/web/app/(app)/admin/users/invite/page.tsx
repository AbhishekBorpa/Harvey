"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@harvey/ui";

export default function AdminUsersInvitePage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState("associate");
  const [groups, setGroups] = React.useState<string[]>([]);
  const [availableGroups, setAvailableGroups] = React.useState<string[]>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/admin/groups", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setAvailableGroups((d.groups ?? []).map((g: { name: string }) => g.name)))
      .catch(() => {});
  }, []);

  const invite = async () => {
    if (!email.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users/invite", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), name: email.trim().split("@")[0], role, groups }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to send invitation");
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send invitation");
      setSubmitting(false);
    }
  };

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Invite user
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Invite a new member to this workspace.
          </p>
        </div>
      </div>

      <div className="mt-34 max-w-[480px]">
        <div className="field mb-18">
          <label htmlFor="email" className="block text-[12px] font-medium text-ink2 mb-6">Work email</label>
          <input
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@firm.com"
            className="w-full h-[34px] px-11 border border-line rounded-8 bg-white font-sans text-[13px] outline-none"
          />
        </div>

        <div className="field mb-18">
          <label htmlFor="role" className="block text-[12px] font-medium text-ink2 mb-6">Role</label>
          <select
            id="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full h-[34px] px-11 border border-line rounded-8 bg-white font-sans text-[13px] outline-none appearance-none"
          >
            <option value="partner">Partner</option>
            <option value="associate">Associate</option>
            <option value="counsel">Counsel</option>
            <option value="paralegal">Paralegal</option>
          </select>
        </div>

        <div className="field mb-18">
          <label htmlFor="groups" className="block text-[12px] font-medium text-ink2 mb-6">Access groups</label>
          <div className="flex flex-wrap gap-6">
            {availableGroups.length === 0 && <span className="text-[12px] text-faint">No groups yet.</span>}
            {availableGroups.map((g) => (
              <button
                key={g}
                onClick={() => setGroups(groups.includes(g) ? groups.filter((x) => x !== g) : [...groups, g])}
                className={`flex items-center gap-6 h-[30px] px-10 rounded-8 border font-sans text-[12.5px] whitespace-nowrap transition-colors duration-120 ${
                  groups.includes(g)
                    ? "bg-hover-ghost-bg border-[#4E7D68] text-ink"
                    : "border-line bg-white text-ink2 hover:bg-hover-ghost-bg hover:border-hover-ghost-border"
                }`}
              >
                <span className={`w-[14px] h-[14px] rounded-4 shrink-0 border ${
                  groups.includes(g) ? "bg-green border-[#4E7D68]" : "border-border-active bg-white"
                }`} />
                {g}
              </button>
            ))}
          </div>
        </div>
        {error && <p className="mt-12 text-[12.5px] text-red">{error}</p>}
        {done && <p className="mt-12 text-[12.5px] text-green">Invitation sent.</p>}

        <div className="flex items-center justify-between mt-24">
          <Button variant="ghost" size="md" className="w-[120px]" onClick={() => router.push("/admin/users")}>
            Cancel
          </Button>
          <Button variant="dark" size="md" className="w-[120px]" disabled={!email.trim() || submitting || done} onClick={invite}>
            {submitting ? "Sending…" : "Send invitation"}
          </Button>
        </div>
      </div>
    </main>
  );
}
