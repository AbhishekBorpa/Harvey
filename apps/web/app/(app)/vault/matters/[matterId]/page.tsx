"use client";

import * as React from "react";
import { Pill, AvatarStack } from "@harvey/ui";
import Link from "next/link";

const matterDocs = [
  { name: "Delta_Supply_Agreement_2024.pdf", type: "PDF", size: "2.4 MB", by: "MT", added: "2h ago", status: "Reviewed", statusVariant: "done", icon: "pdf" },
  { name: "Amendment_No2_Delta_Supply.pdf", type: "PDF", size: "640 KB", by: "MT", added: "2h ago", status: "Reviewed", statusVariant: "done", icon: "pdf" },
  { name: "Delta_Supply_Side_Letter.pdf", type: "PDF", size: "210 KB", by: "MT", added: "2 days ago", status: "In review", statusVariant: "prog", icon: "pdf" },
  { name: "Delta_Supply_Pricing_Schedule.xlsx", type: "XLSX", size: "88 KB", by: "RS", added: "3 days ago", status: "—", statusVariant: null, icon: "xls" },
  { name: "Delta_Supply_Board_Minutes.docx", type: "DOCX", size: "144 KB", by: "AK", added: "5 days ago", status: "—", statusVariant: null, icon: "doc" },
  { name: "Delta_Supply_DD_Checklist.xlsx", type: "XLSX", size: "62 KB", by: "AK", added: "6 days ago", status: "—", statusVariant: null, icon: "xls" },
];

export default function MatterDetailPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[22px_40px_40px_32px]">
      <div style={{ display: "flex", alignItems: "center" }}>
        <div className="crumb flex items-center gap-7 text-[12.5px] text-faint">
          <Link href="/vault">
            <span>Vault</span>
          </Link>
          <span>/</span>
          <b className="text-ink font-medium">Delta Supply</b>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <button className="btn ghost flex items-center gap-6 h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border" onClick={() => {}}>
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M8 3.4v9.2M3.4 8h9.2" />
            </svg>
            Add documents
          </button>
          <Link href="/threads/new">
            <button className="btn dark flex items-center gap-6 h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap bg-ink text-white hover:bg-hover-dark">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 10.4a2 2 0 0 1-2 2H4.8L2 15V4.6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z" />
              </svg>
              Ask about this matter
            </button>
          </Link>
        </div>
      </div>

      <div className="hd flex gap-14 items-flex-start mt-20">
        <span className="mtile w-[42px] h-[42px] shrink-0 rounded-11 bg-fill flex items-center justify-center text-ink">
          <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1.9 4.9a1.5 1.5 0 0 1 1.5-1.5h2.4l1.5 1.7h4.9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5H3.4a1.5 1.5 0 0 1-1.5-1.5z" />
          </svg>
        </span>
        <div>
          <h1 className="m-0 text-[22px] font-semibold tracking-[-0.018em] flex items-center gap-[10px]">
            Delta Supply
            <Pill variant="green" className="h-[20px] px-[7px] rounded-[5px] border-[1px] border-green-pill-border text-[11px] font-medium text-green bg-green-pill-bg">
              <span className="i w-[5px] h-[5px] rounded-full bg-green" />
              Active
            </Pill>
          </h1>
          <p className="mt-6 text-[13px] text-meta max-w-[660px] leading-[1.5]">
            Supply agreement, amendments and related correspondence for the Delta Supply engagement.
          </p>
          <div className="hdmeta mt-10 flex items-center gap-16 text-[12px] text-faint">
            <span>Client · Delta Holdings Ltd</span>
            <span>96 documents</span>
            <span className="avs flex ml-6 pl-2">
              <AvatarStack labels={["MT", "AK", "RS", "JL"]} />
            </span>
          </div>
        </div>
      </div>

      <div className="tabs flex items-center gap-2 mt-24 border-b border-line">
        <Link href="/vault/matters/delta-supply" className="tab on h-[34px] px-12 text-[12.5px] text-ink font-medium border-b-[1.5px] border-b-ink mb-[-1px]">
          Documents <span className="n text-[11px] text-faint ml-5">96</span>
        </Link>
        <Link href="#" className="tab h-[34px] px-12 text-[12.5px] text-meta border-b-[1.5px] border-transparent mb-[-1px] hover:text-ink">
          Review tables <span className="n text-[11px] text-faint ml-5">3</span>
        </Link>
        <Link href="#" className="tab h-[34px] px-12 text-[12.5px] text-meta border-b-[1.5px] border-transparent mb-[-1px] hover:text-ink">
          Assistant <span className="n text-[11px] text-faint ml-5">12</span>
        </Link>
        <Link href="#" className="tab h-[34px] px-12 text-[12.5px] text-meta border-b-[1.5px] border-transparent mb-[-1px] hover:text-ink">
          Activity
        </Link>
      </div>

      <div className="cols flex gap-24 mt-20 items-flex-start">
        <div className="left flex-1 min-w-0">
          <div className="toolbar flex items-center gap-8 mb-12">
            <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[240px]">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <circle cx="7.1" cy="7.1" r="4.4" />
                <path d="M10.4 10.4 13.2 13.2" />
              </svg>
              <input
                type="text"
                placeholder="Search this matter"
                aria-label="Search this matter"
                className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink"
              />
            </label>
            <button className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 font-sans text-[12.5px] text-ink hover:bg-hover-ghost-bg" onClick={() => {}}>
              Type
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 6.4 8 3.4l3 3M11 9.6 8 12.6l-3-3" />
              </svg>
            </button>
            <button className="fbtn flex items-center gap-7 h-[30px] px-10 border border-line rounded-8 font-sans text-[12.5px] text-ink hover:bg-hover-ghost-bg" onClick={() => {}}>
              Status
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 6.4 8 3.4l3 3M11 9.6 8 12.6l-3-3" />
              </svg>
            </button>
          </div>

          <div className="tablewrap border border-line rounded-10 overflow-hidden">
            <div className="thead grid grid-cols-[26px_2.6fr_0.55fr_0.6fr_0.5fr_0.7fr_0.9fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
              <span></span>
              <span>Document</span>
              <span>Type</span>
              <span>Size</span>
              <span>Added by</span>
              <span>Added</span>
              <span>Status</span>
              <span></span>
            </div>
            {matterDocs.map((doc) => (
              <Link key={doc.name} href={`/documents/${doc.name.replace(/\.[^/.]+$/, "")}`} className="block">
                <div className="drow grid grid-cols-[26px_2.6fr_0.55fr_0.6fr_0.5fr_0.7fr_0.9fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 cursor-pointer hover:bg-hover-card">
                  <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
                  <span className="dname flex items-center gap-9 text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">
                    <span className={`di w-[20px] h-[20px] shrink-0 rounded-5 flex items-center justify-center ${doc.icon === "pdf" ? "bg-chip-pdf" : doc.icon === "doc" ? "bg-chip-doc" : "bg-chip-xls"}`}>
                      {doc.icon === "pdf" && (
                        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="#B0303F" strokeWidth="1.4" strokeLinejoin="round">
                          <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
                          <path d="M9.2 2.4v3.6h3.6" />
                        </svg>
                      )}
                      {doc.icon === "doc" && (
                        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="#2B5FA8" strokeWidth="1.4" strokeLinejoin="round">
                          <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
                          <path d="M9.2 2.4v3.6h3.6" />
                          <path d="M5.8 9.4h4.4M5.8 11.4h3" />
                        </svg>
                      )}
                      {doc.icon === "xls" && (
                        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="#2F7A4F" strokeWidth="1.4">
                          <rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.6" />
                          <path d="M2.6 6.4h10.8M6.6 6.4v7" />
                        </svg>
                      )}
                    </span>
                    {doc.name}
                  </span>
                  <span className="dt text-meta text-[12px]">{doc.type}</span>
                  <span className="ds text-meta text-[12px]">{doc.size}</span>
                  <span className="dby text-meta text-[12px]"><span className="av sm w-[19px] h-[19px] rounded-full bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center border-[1.5px] border-white ml-0">{doc.by}</span></span>
                  <span className="dw text-meta text-[12px]">{doc.added}</span>
                  <span className="dst">
                    {doc.statusVariant === "done" && <span className="st text-[11px] font-medium text-green">{doc.status}</span>}
                    {doc.statusVariant === "prog" && <span className="st text-[11px] font-medium text-amber">{doc.status}</span>}
                    {doc.statusVariant === null && <span className="dash text-faint">—</span>}
                  </span>
                  <button className="dots w-[24px] h-[24px] rounded-6 flex items-center justify-center text-faint hover:bg-fill hover:text-ink2" aria-label="More">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <circle cx="5.5" cy="12" r="1.6" />
                      <circle cx="12" cy="12" r="1.6" />
                      <circle cx="18.5" cy="12" r="1.6" />
                    </svg>
                  </button>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="right w-[280px] shrink-0">
          <div className="card border border-line rounded-10 p-[15px_16px] mb-14">
            <h2 className="m-0 mb-10 text-[12.5px] font-semibold">Matter details</h2>
            {[
              ["Client", "Delta Holdings Ltd"],
              ["Matter number", "1042-DS"],
              ["Lead partner", "Michael Turner"],
              ["Opened", "14 Aug 2026"],
              ["Access", "M&A group"],
            ].map(([label, value]) => (
              <div key={label} className="kv flex justify-between gap-12 text-[12px] text-meta py-6 border-t border-divider-kv">
                <span>{label}</span>
                <b className="font-medium text-ink text-right">{value}</b>
              </div>
            ))}
          </div>

          <div className="card border border-line rounded-10 p-[15px_16px] mb-14">
            <h2 className="m-0 mb-10 text-[12.5px] font-semibold">Recent activity</h2>
            {[
              { avatar: "MT", name: "Michael Turner", action: "ran Diligence summariser", time: "2 hours ago" },
              { avatar: "AK", name: "Abhishek Kuntal", action: "added 2 documents", time: "Yesterday" },
              { avatar: "RS", name: "Rachel Stone", action: "created a review table", time: "2 days ago" },
              { avatar: "MT", name: "Michael Turner", action: "shared the matter with M&A", time: "4 days ago" },
            ].map((a) => (
              <div key={a.action} className="act flex gap-9 px-0 py-8 border-t border-divider-kv text-[11.5px] text-meta leading-[1.45]">
                <span className="av w-[19px] h-[19px] shrink-0 mt-1 rounded-full bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center border-[1.5px] border-white">{a.avatar}</span>
                <span>
                  <b className="text-ink2 font-medium">{a.name}</b> {a.action}
                  <span className="t block mt-2 text-faint">{a.time}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
