"use client";

import * as React from "react";

const recentDocs = [
  { name: "Delta_Supply_Agreement_2024.pdf", type: "PDF", size: "2.4 MB", by: "MT", added: "2h ago", status: "Reviewed" },
  { name: "Amendment_No2_Delta_Supply.pdf", type: "PDF", size: "640 KB", by: "MT", added: "2h ago", status: "Reviewed" },
];

export default function DocumentUploadPage() {
  const [dropActive, setDropActive] = React.useState(false);

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Add documents
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Upload documents to Delta Supply. PDF, DOCX, XLSX and email files are supported.
          </p>
        </div>
      </div>

      <div className="mt-34">
        <div className={`border-2 border-dashed rounded-10 p-32 text-center cursor-pointer transition-colors duration-120 ${
          dropActive ? "bg-[#FCFCFB] border-[#4E7D68]" : "border-[#E3E2DF] bg-[#FAFAF9] text-meta hover:bg-[#FCFCFB] hover:border-[#E2E1DE]"
        }`} onDragEnter={() => setDropActive(true)} onDragLeave={() => setDropActive(false)} onDrop={() => setDropActive(false)}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-8 text-meta">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <p className="text-[13.5px] text-ink font-medium mb-2">Drag files here or click to browse</p>
          <p className="text-[11.5px] text-faint">PDF · DOCX · XLSX · EML · MSG · Up to 200 MB each</p>
          <button className="mt-12 dark h-[32px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap bg-ink text-white">
            Browse files
          </button>
        </div>
      </div>

      <div className="mt-24 border border-line rounded-10 overflow-hidden">
        <div className="thead grid grid-cols-[26px_3fr_1fr_1fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
          <span></span>
          <span>Document</span>
          <span>Type</span>
          <span>Size</span>
          <span>Added by</span>
          <span>Added</span>
          <span></span>
        </div>
        {recentDocs.map((doc) => (
          <div key={doc.name} className="drow grid grid-cols-[26px_3fr_1fr_1fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 cursor-pointer hover:bg-[#FCFCFB]">
            <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
            <span className="dname flex items-center gap-9 text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">
              <span className="di w-[20px] h-[20px] shrink-0 rounded-5 bg-[#FDF1F2] flex items-center justify-center">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="#B0303F" strokeWidth="1.4" strokeLinejoin="round">
                  <path d="M9.4 2.4H4.6a1.4 1.4 0 0 0-1.4 1.4v8.4a1.4 1.4 0 0 0 1.4 1.4h6.8a1.4 1.4 0 0 0 1.4-1.4V5.8z" />
                  <path d="M9.2 2.4v3.6h3.6" />
                </svg>
              </span>
              {doc.name}
            </span>
            <span className="dt text-meta text-[12px]">{doc.type}</span>
            <span className="ds text-meta text-[12px]">{doc.size}</span>
            <span className="dby text-meta text-[12px]"><span className="av sm w-[19px] h-[19px] rounded-full bg-[#EFEDEA] text-[#6E6C68] text-[8px] font-semibold flex items-center justify-center border-[1.5px] border-white ml-0">{doc.by}</span></span>
            <span className="dw text-meta text-[12px]">{doc.added}</span>
            <span className="st text-[11px] font-medium text-[#4E7D68]">{doc.status}</span>
          </div>
        ))}
      </div>
    </main>
  );
}
