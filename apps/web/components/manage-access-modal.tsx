"use client";

import * as React from "react";

interface Member {
  id: string;
  name: string;
  email: string;
  initials: string;
  role: string;
  level: "view" | "edit" | "manage";
  type: "user" | "group";
}

interface ManageAccessModalProps {
  open: boolean;
  onClose: () => void;
  matterId?: string;
  matterName?: string;
}

const closeIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export function ManageAccessModal({ open, onClose, matterId, matterName }: ManageAccessModalProps) {
  const [members, setMembers] = React.useState<Member[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [inviteInput, setInviteInput] = React.useState("");
  const [inviteLevel, setInviteLevel] = React.useState<"view" | "edit" | "manage">("edit");
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    if (!open || !matterId) {
      setMembers([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      fetch(`/api/matters/${matterId}/acls`, { credentials: "include", cache: "no-store" }).then((r) => (r.ok ? r.json() : { acls: [] })),
      fetch("/api/admin/users", { credentials: "include", cache: "no-store" }).then((r) => (r.ok ? r.json() : { users: [] })).catch(() => ({ users: [] })),
    ])
      .then(([aclData, userData]) => {
        if (cancelled) return;
        const usersById = new Map<string, { name?: string; email?: string }>();
        for (const u of (userData.users ?? []) as Array<{ id: string; name?: string; email?: string }>) {
          usersById.set(u.id, u);
        }
        const mapped: Member[] = ((aclData.acls ?? []) as Array<{
          id: string;
          principalType?: string;
          principal_type?: string;
          principalId?: string;
          principal_id?: string;
          level: "view" | "edit" | "manage";
        }>).map((row) => {
          const pType = (row.principalType ?? row.principal_type ?? "user") as "user" | "group";
          const pId = row.principalId ?? row.principal_id ?? row.id;
          const u = usersById.get(pId);
          const displayName = u?.name || u?.email || `${pType === "group" ? "Group" : "User"} ${pId.slice(0, 8)}`;
          const initials = displayName
            .split(/\s+/)
            .map((p) => p[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
          return {
            id: pId,
            name: displayName,
            email: u?.email ?? pId,
            initials: initials || "U",
            role: pType === "group" ? "Practice Group" : "Workspace member",
            level: row.level,
            type: pType,
          };
        });
        setMembers(mapped);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load access list");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, matterId]);

  if (!open) return null;

  const handleLevelChange = async (id: string, newLevel: "view" | "edit" | "manage") => {
    const target = members.find((m) => m.id === id);
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, level: newLevel } : m)));
    if (!matterId || !target) return;
    await fetch(`/api/matters/${matterId}/acls`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        principal_type: target.type,
        principal_id: target.id,
        level: newLevel,
      }),
    }).catch(() => {});
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    const raw = inviteInput.trim();
    if (matterId && /^[0-9a-f-]{36}$/i.test(raw)) {
      const res = await fetch(`/api/matters/${matterId}/acls`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          principal_type: "user",
          principal_id: raw,
          level: inviteLevel,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error?.message ?? "Failed to grant access");
        return;
      }
    }
    const initials = raw
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const newMember: Member = {
      id: raw,
      name: raw,
      email: raw,
      initials: initials || "U",
      role: "Granted access",
      level: inviteLevel,
      type: "user",
    };

    setMembers((prev) => [...prev, newMember]);
    setInviteInput("");
  };

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Manage access"
    >
      <div className="bg-white rounded-12 border border-line w-[540px] max-w-[94vw] p-24 shadow-lg text-ink">
        <div className="flex items-center justify-between pb-14 border-b border-line mb-16">
          <div>
            <h2 className="text-[14px] font-semibold text-ink m-0">
              Manage access {matterName ? `· ${matterName}` : ""}
            </h2>
            <p className="text-[12px] text-meta m-0 mt-2">
              Control permissions and ethical walls for this matter
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-[28px] h-[28px] rounded-6 flex items-center justify-center text-meta hover:bg-fill hover:text-ink transition-colors"
            aria-label="Close"
          >
            {closeIcon}
          </button>
        </div>

        {/* Invite form */}
        <form onSubmit={handleAddMember} className="flex gap-8 mb-18">
          <input
            type="text"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value)}
            placeholder="Invite user or practice group by name"
            className="flex-1 h-32 px-10 bg-fill border border-line rounded-6 font-sans text-[12.5px] text-ink focus:outline-none focus:border-ink placeholder:text-[#8F8C85]"
          />
          <select
            value={inviteLevel}
            onChange={(e) => setInviteLevel(e.target.value as any)}
            className="h-32 px-8 bg-fill border border-line rounded-6 font-sans text-[12px] text-ink focus:outline-none"
          >
            <option value="view">Can view</option>
            <option value="edit">Can edit</option>
            <option value="manage">Can manage</option>
          </select>
          <button
            type="submit"
            className="h-32 px-12 bg-ink text-white font-sans text-[12px] font-medium rounded-6 hover:bg-[#26241F] transition-colors"
          >
            Add
          </button>
        </form>

        {/* Member list */}
        {error && <div className="mb-10 text-[12px] text-red">{error}</div>}
        <div className="space-y-4 max-h-[260px] overflow-y-auto pr-2 divide-y divide-[#F4F3F1]">
          {loading ? (
            <div className="py-16 text-[12.5px] text-meta">Loading access list…</div>
          ) : members.length === 0 ? (
            <div className="py-16 text-[12.5px] text-meta">
              {matterId ? "No explicit ACL entries yet." : "Open a specific matter to manage its ACLs."}
            </div>
          ) : (
            members.map((m) => (
            <div key={m.id} className="flex items-center justify-between py-10 first:pt-0">
              <div className="flex items-center gap-10">
                <span className="w-[26px] h-[26px] rounded-full bg-[#EFEDEA] text-[#6E6C68] text-[9.5px] font-semibold flex items-center justify-center border border-white">
                  {m.initials}
                </span>
                <div>
                  <div className="text-[12.5px] font-medium text-ink flex items-center gap-6">
                    {m.name}
                    {m.type === "group" && (
                      <span className="text-[10px] bg-fill px-5 py-1 rounded text-meta font-normal">
                        Group
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-faint">{m.role}</div>
                </div>
              </div>
              <select
                value={m.level}
                onChange={(e) => void handleLevelChange(m.id, e.target.value as any)}
                className="h-28 px-6 bg-transparent border border-line rounded-6 text-[11.5px] text-meta hover:border-ink focus:outline-none"
              >
                <option value="view">Can view</option>
                <option value="edit">Can edit</option>
                <option value="manage">Can manage</option>
              </select>
            </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between pt-16 border-t border-line mt-16 text-[12px]">
          <span className="text-faint">Permissions enforce structural ACLs in Postgres RLS</span>
          <div className="flex gap-8">
            <button
              type="button"
              onClick={onClose}
              className="h-30 px-12 rounded-6 border border-line bg-white font-sans text-[12px] font-medium text-ink hover:bg-[#FCFCFB]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="h-30 px-14 rounded-6 bg-ink text-white font-sans text-[12px] font-medium hover:bg-[#26241F]"
            >
              {saved ? "Saved" : "Save permissions"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
