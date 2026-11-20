"use client";

import * as React from "react";
import { Button } from "@harvey/ui";
import Link from "next/link";

export default function DraftNewPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            New draft
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Create a new document from a template or from scratch.
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <Link href="/drafts">
            <Button variant="ghost" size="md" className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-[#FCFCFB] hover:border-[#E2E1DE]">
              Back to drafts
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-34 max-w-[620px]">
        <div className="field mb-18">
          <label htmlFor="title" className="block text-[12px] font-medium text-ink2 mb-6">Document title</label>
          <input
            id="title"
            className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none"
            placeholder="e.g. Termination notice — Delta Supply"
          />
        </div>

        <div className="field mb-18">
          <label htmlFor="matter" className="block text-[12px] font-medium text-ink2 mb-6">Matter</label>
          <select id="matter" className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none appearance-none">
            <option>Delta Supply</option>
            <option>Statements (A&W)</option>
            <option>Supply Agreements</option>
          </select>
        </div>

        <div className="field mb-18">
          <label htmlFor="template" className="block text-[12px] font-medium text-ink2 mb-6">Template</label>
          <select id="template" className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none appearance-none">
            <option>Blank document</option>
            <option>Termination notice</option>
            <option>Engagement letter</option>
            <option>Board minutes</option>
          </select>
        </div>

        <div className="flex items-center justify-between mt-24">
          <Link href="/drafts">
            <Button variant="ghost" size="md" className="w-[120px]">
              Cancel
            </Button>
          </Link>
          <Button variant="dark" size="md" className="w-[120px]">
            Create draft
          </Button>
        </div>
      </div>
    </main>
  );
}
