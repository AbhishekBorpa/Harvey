"use client";

import * as React from "react";
import { Button } from "@harvey/ui";
import Link from "next/link";

const columns = [
  { name: "Agreement Parties", type: "Text", required: true },
  { name: "Force Majeure Clause", type: "Text", required: true },
  { name: "Concise Summary", type: "Text", required: true },
  { name: "Date of execution", type: "Date", required: true },
];

export default function TableNewPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            New review table
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Extract terms across a document set into a structured table.
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <Link href="/tables">
            <Button variant="ghost" size="md" className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-[#FCFCFB] hover:border-[#E2E1DE]">
              Back to tables
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-34 max-w-[620px]">
        <div className="field mb-18">
          <label htmlFor="title" className="block text-[12px] font-medium text-ink2 mb-6">Table title</label>
          <input
            id="title"
            className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none"
            placeholder="e.g. Credit agreements — key terms"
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
          <label htmlFor="documents" className="block text-[12px] font-medium text-ink2 mb-6">Documents</label>
          <div className="border border-[#E3E2DF] rounded-8 bg-white p-10 min-h-[120px]">
            <p className="text-[11.5px] text-meta">Select the documents to include in this review table.</p>
            <div className="mt-6 flex flex-wrap gap-4">
              {["Delta_Supply_Agreement_2024.pdf", "Amendment_No2_Delta_Supply.pdf", "Delta_Supply_Side_Letter.pdf"].map((doc) => (
                <span key={doc} className="flex items-center gap-6 h-[30px] px-10 rounded-8 border border-[#E3E2DF] bg-white font-sans text-[12.5px] whitespace-nowrap">
                  <input type="checkbox" defaultChecked className="w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 text-ink focus:ring-0" />
                  {doc}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="field mb-18">
          <label className="block text-[12px] font-medium text-ink2 mb-6">Columns to extract</label>
          <div className="space-y-4">
            {columns.map((col) => (
              <div key={col.name} className="flex items-center gap-8">
                <input type="checkbox" defaultChecked={col.required} className="w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 text-ink focus:ring-0" />
                <span className="text-[12.5px] font-medium text-ink">{col.name}</span>
                <span className="ml-auto text-[11px] text-meta">{col.type}</span>
                {col.required && <span className="ml-2 text-[10px] font-medium text-[#4E7D68]">required</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between mt-24">
          <Link href="/tables">
            <Button variant="ghost" size="md" className="w-[120px]">
              Cancel
            </Button>
          </Link>
          <Button variant="dark" size="md" className="w-[120px]">
            Create table
          </Button>
        </div>
      </div>
    </main>
  );
}
