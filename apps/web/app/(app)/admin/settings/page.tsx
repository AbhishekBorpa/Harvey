"use client";

import * as React from "react";

export default function AdminSettingsPage() {
  const rows = [
    ["Workspace name", "Whitford Lane LLP"],
    ["Region", "EU · Ireland"],
    ["Plan", "Firm · 50 seats"],
    ["Owner", "Abhishek Kuntal"],
    ["SSO provider", "Entra ID · enforced"],
    ["SCIM", "Groups sync every 15 minutes"],
    ["Default retention", "7 years"],
    ["Litigation hold", "10 years"],
  ];
  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Settings</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">Workspace identity, notifications and the few things you cannot change yourself.</p>
        </div>
      </div>

      <div className="border border-line rounded-10 overflow-hidden mt-24 max-w-[720px]">
        <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Workspace</h2>
        <div className="p-[15px_16px]">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-[#F3F2F0] first:border-t-0"><span>{k}</span><b className="text-ink font-medium text-right">{v}</b></div>
          ))}
        </div>
      </div>

      <div className="border border-line rounded-10 overflow-hidden mt-16 max-w-[720px]">
        <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Notifications</h2>
        <div className="p-0">
          {["Weekly adoption report", "Connector auth failures", "Matter access changes", "New guest invites"].map((t) => (
            <div key={t} className="flex items-center gap-12 px-16 py-[13px] border-b border-[#F4F3F1] last:border-b-0">
              <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{t}</b></div>
              <span className="w-[34px] h-[20px] rounded-full relative cursor-pointer flex-0-0-34 bg-green"><span className="absolute top-[2px] left-[16px] w-[16px] h-[16px] rounded-full bg-white shadow" /></span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}