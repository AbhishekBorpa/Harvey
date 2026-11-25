"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@harvey/ui";

const kinds = [
  { name: "Prompt", icon: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><path d="M9.9 2.7 13.3 6.1 6.2 13.2l-3.5.7.7-3.5z" /></svg> },
  { name: "Playbook", icon: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><path d="M8 3.4C6.9 2.4 5.4 2 3.8 2H2.6v9.6h1.6c1.4 0 2.8.4 3.8 1.4 1-1 2.4-1.4 3.8-1.4h1.6V2h-1.2c-1.6 0-3.1.4-4.2 1.4z" /><path d="M8 3.4v9.6" /></svg> },
  { name: "Template", icon: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round"><rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.8" /><path d="M2.6 6.4h10.8M6.4 2.6v10.8" /></svg> },
];

export default function LibraryNewPage() {
  const [kind, setKind] = React.useState("Prompt");

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            New library item
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Save a prompt, playbook or template that your firm reuses.
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <Link href="/library">
            <Button variant="ghost" size="md" className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-[#FCFCFB] hover:border-[#E2E1DE]">
              Cancel
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-34 max-w-[620px]">
        <div className="field mb-18">
          <label htmlFor="kind" className="block text-[12px] font-medium text-ink2 mb-6">Type</label>
          <div className="flex gap-10">
            {kinds.map((k) => (
              <button
                key={k.name}
                onClick={() => setKind(k.name)}
                className={`flex flex-col items-center gap-4 cursor-pointer transition-colors duration-120 ${
                  kind === k.name ? "bg-[#FCFCFB] border-[#4E7D68]" : "border-transparent hover:bg-[#FAFAF9]"
                } w-[100px] p-8 rounded-8 border text-center`}
              >
                {k.icon}
                <span className="text-[12px] font-medium text-ink">{k.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="field mb-18">
          <label htmlFor="title" className="block text-[12px] font-medium text-ink2 mb-6">Title</label>
          <input
            id="title"
            className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none"
            placeholder="e.g. Termination clause review"
          />
        </div>

        <div className="field mb-18">
          <label htmlFor="desc" className="block text-[12px] font-medium text-ink2 mb-6">Description</label>
          <textarea
            id="desc"
            className="w-full border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none p-[10px_11px] leading-[1.62] resize-vertical min-h-[120px]"
            placeholder="What does this prompt, playbook or template do?"
          />
        </div>

        <div className="field mb-18">
          <label className="block text-[12px] font-medium text-ink2 mb-6">Practice area tags</label>
          <div className="flex flex-wrap gap-6">
            {["Litigation", "Contracts", "M&A", "Real Estate", "Employment", "Corporate"].map((tag) => (
              <button
                key={tag}
                className="flex items-center gap-6 h-[30px] px-10 rounded-8 border border-[#E3E2DF] bg-white font-sans text-[12.5px] whitespace-nowrap hover:bg-[#FCFCFB] hover:border-[#E2E1DE]"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between mt-24">
          <Link href="/library">
            <Button variant="ghost" size="md" className="w-[120px]">
              Cancel
            </Button>
          </Link>
          <Button variant="dark" size="md" className="w-[120px]">
            Save
          </Button>
        </div>
      </div>
    </main>
  );
}
