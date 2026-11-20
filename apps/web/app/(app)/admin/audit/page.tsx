"use client";

import * as React from "react";

const events = [
  { actor: "Michael Turner", action: "matter.created", resource: "Delta Supply", time: "2h ago", traceId: "a1b2c3d4" },
  { actor: "Abhishek Kuntal", action: "document.uploaded", resource: "Amendment_No2.pdf", time: "5h ago", traceId: "e5f6g7h8" },
  { actor: "Rachel Stone", action: "message.stream_completed", resource: "Thread — Termination provisions", time: "1d ago", traceId: "i9j0k1l2" },
  { actor: "Michael Turner", action: "tool.approved", resource: "Run — Diligence summariser", time: "1d ago", traceId: "m3n4o5p6" },
  { actor: "James Liu", action: "user.invited", resource: "jliu@firm.com", time: "2d ago", traceId: "q7r8s9t0" },
];

export default function AdminAuditPage() {
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Audit log</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Every action in the workspace, with trace IDs</p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <label className="search flex items-center gap-8 h-[30px] px-10 bg-[#F7F6F4] rounded-8 text-meta w-[320px] max-w-full">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="7.1" cy="7.1" r="4.4" /><path d="M10.4 10.4 13.2 13.2" /></svg>
            <input type="text" placeholder="Filter by actor, action, resource" aria-label="Filter audit log" className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[12.5px] text-ink" />
          </label>
        </div>
      </div>

      <div className="tablewrap border border-line rounded-10 overflow-hidden mt-34">
        <div className="thead grid grid-cols-[26px_1.5fr_1.5fr_1.5fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
          <span></span><span>Actor</span><span>Action</span><span>Resource</span><span>Time</span><span>Trace ID</span><span></span>
        </div>
        {events.map((e) => (
          <div key={e.traceId} className="drow grid grid-cols-[26px_1.5fr_1.5fr_1.5fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 hover:bg-[#FCFCFB]">
            <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
            <span className="at text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">{e.actor}</span>
            <span className="ac text-meta text-[12px] whitespace-nowrap overflow-hidden text-overflow-ellipsis">{e.action}</span>
            <span className="rs text-meta text-[12px] whitespace-nowrap overflow-hidden text-overflow-ellipsis">{e.resource}</span>
            <span className="tm text-meta text-[12px]">{e.time}</span>
            <span className="tid text-meta text-[12px] whitespace-nowrap overflow-hidden text-overflow-ellipsis">{e.traceId}</span>
            <button className="dots w-[24px] h-[24px] rounded-6 flex items-center justify-center text-faint hover:bg-fill hover:text-ink2" aria-label="More">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18.5" cy="12" r="1.6" /></svg>
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}
