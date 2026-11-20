"use client";

import * as React from "react";
import { MatterCreate } from "@/components/matter-create";
import { EmptyState, ErrorState, Skeleton } from "@harvey/ui";
import { relativeTime, useMatters } from "@/lib/use-matters";
import Link from "next/link";

const recentDocs = [
  { name: "Delta_Supply_Agreement_2024.pdf", matter: "Delta Supply", type: "PDF", size: "2.4 MB", by: "MT", added: "2h ago", icon: "pdf" },
  { name: "Amendment_No2_Delta_Supply.pdf", matter: "Delta Supply", type: "PDF", size: "640 KB", by: "MT", added: "2h ago", icon: "pdf" },
  { name: "Statements_of_Work_AW_Q3.docx", matter: "Statements (A&W)", type: "DOCX", size: "318 KB", by: "AK", added: "Yesterday", icon: "doc" },
  { name: "Supply_Agreement_Greenfield.pdf", matter: "Supply Agreements", type: "PDF", size: "1.1 MB", by: "RS", added: "Yesterday", icon: "pdf" },
  { name: "Delta_Supply_Side_Letter.pdf", matter: "Delta Supply", type: "PDF", size: "210 KB", by: "MT", added: "2 days ago", icon: "pdf" },
  { name: "Statements_AW_Redlines_v4.docx", matter: "Statements (A&W)", type: "DOCX", size: "402 KB", by: "AK", added: "3 days ago", icon: "doc" },
  { name: "Pricing_Schedule_2025.xlsx", matter: "Supply Agreements", type: "XLSX", size: "88 KB", by: "RS", added: "4 days ago", icon: "xls" },
];

export default function VaultPage() {
  const [createOpen, setCreateOpen] = React.useState(false);
  const { matters, loading, error, reload } = useMatters();

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Vault
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Every document you have added to Harvey, organised by matter
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[260px] max-w-full">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="7.1" cy="7.1" r="4.4" />
              <path d="M10.4 10.4 13.2 13.2" />
            </svg>
            <input
              type="text"
              placeholder="Search documents"
              aria-label="Search documents"
              className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink"
            />
          </label>
          <button className="create flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap hover:bg-hover-dark" onClick={() => setCreateOpen(true)}>
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M8 3.4v9.2M3.4 8h9.2" />
            </svg>
            Add documents
          </button>
        </div>
      </div>

      <section className="sec mt-34">
        <div className="sechead flex items-baseline gap-10 mb-14">
          <h2 className="m-0 text-[13px] font-semibold tracking-[-0.006em]">Matters</h2>
          <span className="count text-[12px] text-faint">{loading ? "—" : matters.length}</span>
          <a href="#" className="link ml-auto text-[12.5px] text-meta flex items-center gap-5 hover:text-ink">
            Manage access
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.5 8h7M8.2 4.5 11.7 8l-3.5 3.5" />
            </svg>
          </a>
        </div>
        {error ? (
          <ErrorState message={error} action="Try again" onAction={() => void reload()} />
        ) : null}

        <div className="mgrid grid grid-cols-4 gap-16">
          {loading &&
            Array.from({ length: 4 }).map((_, i) => (
              <article
                key={`skeleton-${i}`}
                className="mcard border border-line rounded-10 p-[15px_16px] bg-white min-h-[132px]"
                aria-hidden="true"
              >
                <Skeleton className="w-[30px] h-[30px] rounded-8" />
                <Skeleton className="mt-[14px] h-[12px] w-[70%]" />
                <Skeleton className="mt-[8px] h-[10px] w-[45%]" />
                <Skeleton className="mt-[18px] h-[10px] w-[55%]" />
              </article>
            ))}

          {!loading &&
            matters.map((m) => (
              <Link key={m.id} href={`/vault/matters/${m.id}`} className="block">
                <article className="mcard border border-line rounded-10 p-[15px_16px] bg-white cursor-pointer hover:bg-card hover:border-[#E2E1DE] transition-colors duration-120">
                  <span className="mtile w-[30px] h-[30px] rounded-8 bg-fill flex items-center justify-center text-ink">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
                      <path d="M1.9 4.9a1.5 1.5 0 0 1 1.5-1.5h2.4l1.5 1.7h4.9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5H3.4a1.5 1.5 0 0 1-1.5-1.5z" />
                    </svg>
                  </span>
                  <h3 className="mt-[11px] m-0 text-[13px] font-semibold tracking-[-0.012em]">{m.name}</h3>
                  <div className="mmeta mt-3 text-[11.5px] text-faint">
                    {m.number} · {m.status}
                  </div>
                  <div className="mfoot mt-12 flex items-center justify-between text-[11px] text-faint">
                    <span>{relativeTime(m.updated_at)}</span>
                  </div>
                </article>
              </Link>
            ))}

          {!loading && !error && matters.length === 0 && (
            <EmptyState
              className="col-span-4 border-0 py-0"
              text="No matters yet. Create one to start adding documents."
              action="New matter"
              onAction={() => setCreateOpen(true)}
            />
          )}

          {!loading && (
            <article
              className="mcard newm border-1 border-dashed border-[#E3E2DF] bg-white flex flex-col items-center justify-center gap-8 text-meta text-[12.5px] min-h-[132px] hover:bg-card hover:text-ink cursor-pointer"
              onClick={() => setCreateOpen(true)}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M8 3.4v9.2M3.4 8h9.2" />
              </svg>
              New matter
            </article>
          )}
        </div>
      </section>

      <section className="sec mt-34">
        <div className="sechead flex items-baseline gap-10 mb-14">
          <h2 className="m-0 text-[13px] font-semibold tracking-[-0.006em]">Recent documents</h2>
          <span className="count text-[12px] text-faint">428</span>
          <a href="#" className="link ml-auto text-[12.5px] text-meta flex items-center gap-5 hover:text-ink">
            Filter
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.6 4h10.8l-4.2 4.8v3.4l-2.4 1.2V8.8z" />
            </svg>
          </a>
        </div>
        <div className="tablewrap border border-line rounded-10 overflow-hidden">
          <div className="thead grid grid-cols-[26px_2.4fr_1.2fr_0.55fr_0.6fr_0.5fr_0.7fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
            <span></span>
            <span>Document</span>
            <span>Matter</span>
            <span>Type</span>
            <span>Size</span>
            <span>Added by</span>
            <span>Added</span>
            <span></span>
          </div>
          {recentDocs.map((doc) => (
            <Link key={doc.name} href={`/documents/${doc.name.replace(/\.[^/.]+$/, "")}`} className="block">
              <div className="drow grid grid-cols-[26px_2.4fr_1.2fr_0.55fr_0.6fr_0.5fr_0.7fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 cursor-pointer hover:bg-hover-card">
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
                <span className="dm text-meta text-[12px] whitespace-nowrap overflow-hidden text-overflow-ellipsis">{doc.matter}</span>
                <span className="dt text-meta text-[12px]">{doc.type}</span>
                <span className="ds text-meta text-[12px]">{doc.size}</span>
                <span className="dby text-meta text-[12px]"><span className="av sm w-[19px] h-[19px] rounded-full bg-avatar-bg text-avatar-text text-[8px] font-semibold flex items-center justify-center border-[1.5px] border-white ml-0">{doc.by}</span></span>
                <span className="dw text-meta text-[12px]">{doc.added}</span>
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
        <div className="tfoot flex items-center justify-between mt-12 text-[12px] text-faint">
          <span>Showing 7 of 428 documents</span>
          <span>Sorted by date added</span>
        </div>
      </section>

      <MatterCreate open={createOpen} onClose={() => setCreateOpen(false)} />
    </main>
  );
}
