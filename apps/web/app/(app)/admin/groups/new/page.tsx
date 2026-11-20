"use client";

import * as React from "react";
import { Button } from "@harvey/ui";

export default function AdminGroupsNewPage() {
  const [name, setName] = React.useState("");

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            New group
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Create a new access group for the Whitford Lane workspace.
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
              <input type="radio" name="source" defaultChecked className="w-[14px] h-[14px] text-[#4E7D68]" />
              <span className="text-[12.5px] text-ink2">Local (create in Harvey)</span>
            </label>
            <label className="flex items-center gap-6 cursor-pointer">
              <input type="radio" name="source" className="w-[14px] h-[14px] text-ink2" />
              <span className="text-[12.5px] text-ink2">SCIM (synced from IdP)</span>
            </label>
          </div>
        </div>

        <div className="mt-24 border-t border-[#F3F2F0] pt-16">
          <p className="text-[11.5px] text-faint">
            Groups control document access. Members can see all matters shared with the group.
          </p>
        </div>

        <div className="flex items-center justify-between mt-24">
          <Button variant="ghost" size="md" className="w-[120px]">
            Cancel
          </Button>
          <Button variant="dark" size="md" className="w-[120px]" disabled={!name}>
            Create group
          </Button>
        </div>
      </div>
    </main>
  );
}
