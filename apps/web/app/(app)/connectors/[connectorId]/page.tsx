"use client";

import * as React from "react";
import { Button } from "@harvey/ui";
import Link from "next/link";

const connectors = [
  { name: "iManage", icon: <svg width="38" height="38" viewBox="0 0 40 40" role="img" aria-label="iManage"><path d="M5.4 20.6C5.4 12.4 11 6.9 19.6 6.9c8.1 0 15.1 4.7 15.6 12.6.5 8.1-6.6 14.1-15.1 14.1S5.4 28.7 5.4 20.6Z" fill="#0B14D2" /><path d="M6.9 15.2C8.6 10.6 13 7.9 17.2 7.5" stroke="#4FC8F0" strokeWidth="3.4" strokeLinecap="round" fill="none" /><circle cx="13.6" cy="13.9" r="1.45" fill="#fff" /><text x="21" y="26.4" textAnchor="middle" fontSize="14.5" fontWeight="500" fill="#fff">m</text></svg> },
  { name: "NetDocuments", icon: <svg width="41" height="41" viewBox="0 0 44 44" role="img" aria-label="NetDocuments"><rect x="6" y="6" width="32" height="32" fill="#3471DA" /><text x="22.4" y="30.2" textAnchor="middle" fontSize="18.6" fontWeight="600" fill="#fff">nd</text></svg> },
];

export default function ConnectorConfigPage() {
  const [name] = React.useState("iManage");

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div style={{ display: "flex", alignItems: "center" }}>
        <div className="crumb flex items-center gap-7 text-[12.5px] text-faint">
          <Link href="/connectors">Connectors</Link>
          <span>/</span>
          <b className="text-ink font-medium">{name}</b>
        </div>
      </div>

      <div className="hd flex gap-14 items-flex-start mt-20">
        <span className="tile w-[44px] h-[44px] shrink-0 rounded-12 bg-[#F7F6F2] flex items-center justify-center text-[#100F0C]">
          {connectors.find((c) => c.name === name)?.icon}
        </span>
        <div>
          <h1 className="m-0 text-[22px] font-semibold tracking-[-0.018em]">{name}</h1>
          <p className="mt-6 text-[13px] text-meta max-w-[620px] leading-[1.5]">
            Configure access to {name} for your workspace users.
          </p>
          <div className="hdmeta mt-10 flex items-center gap-16 text-[12px] text-faint">
            <span>Type · API</span>
            <span>Status · Connected</span>
            <span>Last synced · 2h ago</span>
          </div>
        </div>
      </div>

      <div className="mt-26">
        <div className="sechead flex items-baseline gap-10 mb-12">
          <h2 className="m-0 text-[12.5px] font-semibold">Authentication</h2>
          <span className="c text-[11.5px] text-faint">OAuth 2.0</span>
        </div>
        <div className="border border-line rounded-10 p-[15px_16px] mb-24">
          <div className="flex items-center justify-between mb-12">
            <span className="text-[12.5px] text-ink">Connection status</span>
            <span className="text-[11px] font-medium text-[#4E7D68]">Connected</span>
          </div>
          <div className="mb-12">
            <label className="block text-[12px] font-medium text-ink2 mb-6">Client ID</label>
            <input className="w-full h-[32px] px-10 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[12.5px] outline-none" placeholder="Enter client ID" />
          </div>
          <div className="mb-12">
            <label className="block text-[12px] font-medium text-ink2 mb-6">Client secret</label>
            <input className="w-full h-[32px] px-10 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[12.5px] outline-none" type="password" placeholder="Enter client secret" />
          </div>
          <Button variant="dark" size="sm" className="h-[32px] px-12 rounded-6 font-sans text-[12.5px] font-medium">
            Reconnect
          </Button>
        </div>
      </div>

      <div className="sechead flex items-baseline gap-10 mb-12">
        <h2 className="m-0 text-[12.5px] font-semibold">Access rules</h2>
        <span className="c text-[11.5px] text-faint">Who can use this connector</span>
      </div>
      <div className="border border-line rounded-10 overflow-hidden mb-24">
        <div className="thead grid grid-cols-[26px_2fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
          <span></span>
          <span>Group</span>
          <span>Access</span>
          <span>Matters</span>
          <span></span>
        </div>
        {[
          { group: "M&A group", access: "Read + write", matters: "Delta Supply, Statements (A&W)" },
          { group: "Litigation", access: "Read only", matters: "Supply Agreements" },
        ].map((g) => (
          <div key={g.group} className="drow grid grid-cols-[26px_2fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 hover:bg-[#FCFCFB]">
            <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
            <span className="text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">{g.group}</span>
            <span className="text-meta text-[12px]">{g.access}</span>
            <span className="text-meta text-[12px] whitespace-nowrap overflow-hidden text-overflow-ellipsis">{g.matters}</span>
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

      <div className="sechead flex items-baseline gap-10 mb-12">
        <h2 className="m-0 text-[12.5px] font-semibold">Capabilities</h2>
        <span className="c text-[11.5px] text-faint">What Harvey can do with this connector</span>
      </div>
      <div className="border border-line rounded-10 overflow-hidden">
        <div className="thead grid grid-cols-[26px_3fr_1fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
          <span></span>
          <span>Capability</span>
          <span>Status</span>
          <span></span>
        </div>
        {[
          { cap: "Search documents", status: "Enabled" },
          { cap: "Read document content", status: "Enabled" },
          { cap: "Write back to source", status: "Disabled" },
        ].map((c) => (
          <div key={c.cap} className="drow grid grid-cols-[26px_3fr_1fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 hover:bg-[#FCFCFB]">
            <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
            <span className="text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">{c.cap}</span>
            <span className={`text-[11px] font-medium ${c.status === "Enabled" ? "text-[#4E7D68]" : "text-[#ADABA5]"}`}>{c.status}</span>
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
    </main>
  );
}
