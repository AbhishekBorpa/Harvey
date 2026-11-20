"use client";

import * as React from "react";
import { Button } from "@harvey/ui";

export default function AdminUsersInvitePage() {
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState("associate");
  const [groups, setGroups] = React.useState(["M&A group"]);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Invite user
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Invite a new member to the Whitford Lane workspace.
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
            className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none"
          />
        </div>

        <div className="field mb-18">
          <label htmlFor="role" className="block text-[12px] font-medium text-ink2 mb-6">Role</label>
          <select
            id="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none appearance-none"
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
            {[
              { name: "M&A group", selected: true },
              { name: "Litigation", selected: false },
              { name: "Real Estate", selected: false },
              { name: "Employment", selected: false },
            ].map((g) => (
              <button
                key={g.name}
                onClick={() => setGroups(g.selected ? groups.filter((x) => x !== g.name) : [...groups, g.name])}
                className={`flex items-center gap-6 h-[30px] px-10 rounded-8 border font-sans text-[12.5px] whitespace-nowrap transition-colors duration-120 ${
                  groups.includes(g.name)
                    ? "bg-[#FCFCFB] border-[#4E7D68] text-ink"
                    : "border-[#E3E2DF] bg-white text-ink2 hover:bg-[#FCFCFB] hover:border-[#E2E1DE]"
                }`}
              >
                <input type="checkbox" defaultChecked={groups.includes(g.name)} className="hidden" />
                <span className={`w-[14px] h-[14px] rounded-4 shrink-0 border ${
                  groups.includes(g.name) ? "bg-[#4E7D68] border-[#4E7D68]" : "border-[#D9D8D5] bg-white"
                }`} />
                {g.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between mt-24">
          <Button variant="ghost" size="md" className="w-[120px]">
            Cancel
          </Button>
          <Button variant="dark" size="md" className="w-[120px]">
            Send invitation
          </Button>
        </div>
      </div>
    </main>
  );
}
