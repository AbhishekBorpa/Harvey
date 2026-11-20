"use client";

import * as React from "react";
import Link from "next/link";

const versions = [
  { version: "1", author: "Michael Turner", date: "14 Aug 2026", pages: "42 pages", size: "2.4 MB", status: "Current" },
  { version: "2", author: "Abhishek Kuntal", date: "12 Aug 2026", pages: "42 pages", size: "2.1 MB", status: "Superseded" },
  { version: "3", author: "Rachel Stone", date: "10 Aug 2026", pages: "40 pages", size: "1.9 MB", status: "Superseded" },
];

export default function DocumentDetailPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div style={{ display: "flex", alignItems: "center" }}>
        <div className="crumb flex items-center gap-7 text-[12.5px] text-faint">
          <Link href="/vault">Vault</Link>
          <span>/</span>
          <Link href="/vault/matters/delta-supply">Delta Supply</Link>
          <span>/</span>
          <b className="text-ink font-medium">Delta_Supply_Agreement_2024.pdf</b>
        </div>
      </div>

      <div className="hd flex gap-14 items-flex-start mt-20">
        <span className="tile w-[44px] h-[44px] shrink-0 rounded-12 bg-fill flex items-center justify-center text-ink">
          <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="#B0303F" strokeWidth="1.4" strokeLinejoin="round">
            <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
            <path d="M9.2 2.4v3.6h3.6" />
          </svg>
        </span>
        <div>
          <h1 className="m-0 text-[22px] font-semibold tracking-[-0.018em]">Delta_Supply_Agreement_2024.pdf</h1>
          <p className="mt-6 text-[13px] text-meta max-w-[660px] leading-[1.5]">
            Supply agreement between Delta Supply Ltd and Whitford Lane Services, executed 14 August 2026.
          </p>
          <div className="hdmeta mt-10 flex items-center gap-16 text-[12px] text-faint">
            <span>Matter · Delta Supply</span>
            <span>42 pages</span>
            <span>2.4 MB</span>
            <span>Uploaded 2 hours ago</span>
          </div>
        </div>
      </div>

      <div className="cols flex gap-24 mt-26 items-flex-start">
        <div className="left flex-1 min-w-0">
          <div className="sechead flex items-baseline gap-10 mb-12">
            <h2 className="m-0 text-[12.5px] font-semibold">Versions</h2>
            <span className="c text-[11.5px] text-faint">{versions.length}</span>
          </div>
          <div className="border border-line rounded-10 overflow-hidden">
            {versions.map((v) => (
              <div key={v.version} className="drow grid grid-cols-[26px_1fr_1fr_1fr_1fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 hover:bg-[#FCFCFB]">
                <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
                <span className="text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">v{v.version}</span>
                <span className="text-meta text-[12px]">{v.author}</span>
                <span className="text-meta text-[12px]">{v.date}</span>
                <span className="text-meta text-[12px]">{v.pages}</span>
                <span className="text-meta text-[12px]">{v.size}</span>
                <span className={`text-[11px] font-medium ${v.status === "Current" ? "text-[#4E7D68]" : "text-[#ADABA5]"}`}>{v.status}</span>
                <button className="dots w-[24px] h-[24px] rounded-6 flex items-center justify-center text-faint hover:bg-fill hover:text-ink2" aria-label="More">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <circle cx="5.5" cy="12" r="1.6" />
                    <circle cx="12" cy="12" r="1.6" />
                    <circle cx="18.5" cy="12" r="1.6" />
                  </svg>
                </button>
              </div>
            ))}
          </div>

          <div className="sechead flex items-baseline gap-10 mt-26 mb-12">
            <h2 className="m-0 text-[12.5px] font-semibold">Extracted text</h2>
            <span className="c text-[11.5px] text-faint">42 pages</span>
          </div>
          <div className="border border-line rounded-10 bg-[#FAFAF9] p-20 h-[400px] overflow-auto text-[12px] leading-[1.6] text-[#524F49]">
            <p>This Supply Agreement is made on 14 August 2026 between:</p>
            <p><strong>Delta Supply Ltd</strong> (company number 08473921) of 100 Victoria Street, London ("the Supplier")</p>
            <p><strong>Whitford Lane Services Limited</strong> (company number 09283746) of 50 Cheapside, London ("the Customer").</p>
            <p>WHEREAS the Supplier is engaged in the business of supplying goods and the Customer wishes to purchase goods from the Supplier on the terms set out in this Agreement.</p>
            <p>IT IS AGREED as follows:</p>
            <p><strong>1. Definitions</strong></p>
            <p>1.1 "Agreement" means this supply agreement, including any schedules and annexes.</p>
            <p>1.2 "Goods" means the goods to be supplied by the Supplier to the Customer as described in Schedule 1.</p>
            <p><strong>2. Supply of Goods</strong></p>
            <p>2.1 The Supplier shall supply the Goods to the Customer in accordance with the terms of this Agreement.</p>
            <p>...</p>
          </div>
        </div>

        <div className="right w-[296px] shrink-0">
          <div className="card border border-line rounded-10 p-[15px_16px] mb-14">
            <h2 className="m-0 mb-10 text-[12.5px] font-semibold">Document details</h2>
            {[
              ["Name", "Delta_Supply_Agreement_2024.pdf"],
              ["Matter", "Delta Supply"],
              ["Type", "PDF"],
              ["Size", "2.4 MB"],
              ["Pages", "42"],
              ["Uploaded by", "Michael Turner"],
              ["Uploaded", "2 hours ago"],
              ["Current version", "1"],
              ["Status", "Active"],
            ].map(([label, value]) => (
              <div key={label} className="kv flex justify-between gap-12 text-[12px] text-meta py-6 border-t border-[#F3F2F0]">
                <span>{label}</span>
                <b className="font-medium text-ink text-right">{value}</b>
              </div>
            ))}
          </div>

          <div className="card border border-line rounded-10 p-[15px_16px] mb-14">
            <h2 className="m-0 mb-10 text-[12.5px] font-semibold">Access</h2>
            <div className="kv flex justify-between gap-12 text-[12px] text-meta py-6 border-t border-[#F3F2F0]">
              <span>Shared with</span>
              <b className="font-medium text-ink text-right">M&A group</b>
            </div>
            <div className="kv flex justify-between gap-12 text-[12px] text-meta py-6">
              <span>Runs as</span>
              <b className="font-medium text-ink text-right">Invoking user</b>
            </div>
          </div>

          <div className="card border border-line rounded-10 p-[15px_16px]">
            <h2 className="m-0 mb-10 text-[12.5px] font-semibold">Actions</h2>
            <button className="w-full flex items-center gap-7 h-[30px] px-12 border border-line rounded-8 bg-white font-sans text-[12.5px] text-ink mb-4 hover:bg-[#FCFCFB]" onClick={() => {}}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3.6v10.2M8.2 7.4 12 3.6l3.8 3.8M4.4 15.4v3.2a1.8 1.8 0 0 0 1.8 1.8h11.6a1.8 1.8 0 0 0 1.8-1.8v-3.2" />
              </svg>
              Download
            </button>
            <button className="w-full flex items-center gap-7 h-[30px] px-12 border border-line rounded-8 bg-white font-sans text-[12.5px] text-ink hover:bg-[#FCFCFB]" onClick={() => {}}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11.6 2.6 13.4 4.4 6.6 11.2l-2.4.6.6-2.4z" />
              </svg>
              Open in editor
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
