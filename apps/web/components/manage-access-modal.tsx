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
  matterName?: string;
}

const defaultMembers: Member[] = [
  { id: "1", name: "Michael Turner", email: "m.turner@firm.com", initials: "MT", role: "Lead Partner", level: "manage", type: "user" },
  { id: "2", name: "Abhishek Kuntal", email: "abhishek@firm.com", initials: "AK", role: "Associate", level: "edit", type: "user" },
  { id: "3", name: "Rachel Stone", email: "r.stone@firm.com", initials: "RS", role: "Partner", level: "manage", type: "user" },
  { id: "4", name: "M&A Group", email: "m-and-a@firm.com", initials: "MA", role: "Practice Group · 14 members", level: "view", type: "group" },
];

const closeIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export function ManageAccessModal({ open, onClose, matterName }: ManageAccessModalProps) {
  const [members, setMembers] = React.useState<Member[]>(defaultMembers);
  const [inviteInput, setInviteInput] = React.useState("");
  const [inviteLevel, setInviteLevel] = React.useState<"view" | "edit" | "manage">("edit");
  const [saved, setSaved] = React.useState(false);

  if (!open) return null;

  const handleLevelChange = (id: string, newLevel: "view" | "edit" | "manage") => {
    setMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, level: newLevel } : m))
    );
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    const name = inviteInput.trim();
    const initials = name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const newMember: Member = {
      id: crypto.randomUUID(),
      name,
      email: `${name.toLowerCase().replace(/\s+/g, ".")}@firm.com`,
      initials: initials || "U",
      role: "Invited user",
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
        <div className="space-y-4 max-h-[260px] overflow-y-auto pr-2 divide-y divide-[#F4F3F1]">
          {members.map((m) => (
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
                onChange={(e) => handleLevelChange(m.id, e.target.value as any)}
                className="h-28 px-6 bg-transparent border border-line rounded-6 text-[11.5px] text-meta hover:border-ink focus:outline-none"
              >
                <option value="view">Can view</option>
                <option value="edit">Can edit</option>
                <option value="manage">Can manage</option>
              </select>
            </div>
          ))}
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
