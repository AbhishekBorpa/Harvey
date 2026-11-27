"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const connectors = [
  { name: "iManage", desc: "Access your iManage content directly within Harvey.", badges: [{ label: "API", on: true }, { label: "MCP", on: false }], logo: <svg width="38" height="38" viewBox="0 0 40 40" role="img" aria-label="iManage"><path d="M5.4 20.6C5.4 12.4 11 6.9 19.6 6.9c8.1 0 15.1 4.7 15.6 12.6.5 8.1-6.6 14.1-15.1 14.1S5.4 28.7 5.4 20.6Z" fill="#0B14D2" /><path d="M6.9 15.2C8.6 10.6 13 7.9 17.2 7.5" stroke="#4FC8F0" strokeWidth="3.4" strokeLinecap="round" fill="none" /><circle cx="13.6" cy="13.9" r="1.45" fill="#fff" /><text x="21" y="26.4" textAnchor="middle" fontSize="14.5" fontWeight="500" fill="#fff">m</text></svg> },
  { name: "SharePoint", desc: "Access your SharePoint or OneDrive files directly within Harvey.", badges: [{ label: "API", on: true }], logo: <svg width="44" height="42" viewBox="0 0 44 44" role="img" aria-label="SharePoint"><circle cx="24.6" cy="14.6" r="9.6" fill="#1E5C5E" /><circle cx="34" cy="25" r="8.2" fill="#4FA3B3" /><circle cx="21.6" cy="32.4" r="8.2" fill="#2CA3D9" opacity="0.9" /><rect x="7.6" y="13.2" width="21.2" height="21.2" rx="3.4" fill="#1E5C5E" /><text x="18.2" y="29.4" textAnchor="middle" fontSize="15" fontWeight="600" fill="#fff">S</text></svg> },
  { name: "Google Drive", desc: "Access your Google Drive files directly within Harvey.", badges: [{ label: "API", on: true }], logo: <svg width="43" height="40" viewBox="0 0 44 44" role="img" aria-label="Google Drive"><path d="M23.5 7 3.5 40h9.2L23.5 20z" fill="#1DA462" /><path d="M23.5 7 41 40h-9.4L23.5 20z" fill="#F9BC15" /><path d="M3.5 40h29.6l-5.2-9.2H12.2z" fill="#2684FC" /><path d="M33.1 40H41l-3.6-6.4h-9.6z" fill="#E94335" /></svg> },
  { name: "Outlook", desc: "Connect your Outlook account to enable full inbox search in Harvey.", badges: [{ label: "API", on: true }], logo: <svg width="41" height="39" viewBox="0 0 44 44" role="img" aria-label="Outlook"><defs><linearGradient id="olA" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#6FD0F7" /><stop offset="1" stopColor="#2E86E8" /></linearGradient><linearGradient id="olB" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#2A6FD4" /><stop offset="1" stopColor="#1B4FB0" /></linearGradient></defs><path d="M15 13.4 31.4 6.6 40 11.2v21.6l-8.6 4.6L15 30.6z" fill="url(#olA)" /><path d="M15 13.4 31.4 6.6 40 11.2 31.4 15.4z" fill="#8FDCF9" /><path d="M15 13.4 31.4 15.4v12.8L15 30.6z" fill="#3E9BEE" opacity="0.55" /><rect x="5.4" y="20.6" width="19.4" height="19.4" rx="4.6" fill="url(#olB)" /><ellipse cx="15.1" cy="30.3" rx="5.5" ry="5.5" fill="none" stroke="#fff" strokeWidth="2.7" /></svg> },
  { name: "Box", desc: "Access your Box content directly within Harvey.", badges: [{ label: "API", on: true }, { label: "MCP", on: true }], logo: <svg width="40" height="40" viewBox="0 0 44 44" role="img" aria-label="Box"><rect x="4" y="4" width="36" height="36" rx="9.4" fill="#2A6FE0" /><text x="22" y="27.4" textAnchor="middle" fontSize="14.6" fontWeight="500" fill="#fff" letterSpacing=".1">box</text></svg> },
  { name: "Gmail", desc: "Access your Gmail emails and attachments directly within Harvey.", badges: [{ label: "API", on: true }], logo: <svg width="42" height="40" viewBox="0 0 44 44" role="img" aria-label="Gmail"><path d="M5 33.4V13.6c0-1 .6-1.9 1.5-2.3L10 9.6v23.8z" fill="#4285F4" /><path d="M34 33.4V9.6l3.5 1.7c.9.4 1.5 1.3 1.5 2.3v19.8z" fill="#34A853" /><path d="M5 13.6 22 26.2l17-12.6v-2.2c0-1.9-2.2-3-3.7-1.9L22 19.1 8.7 9.5C7.2 8.4 5 9.5 5 11.4z" fill="#EA4335" /><path d="M34 9.6h3.5c.9 0 1.5 .7 1.5 1.6v4.4l-5-3.7z" fill="#FBBC04" /></svg> },
  { name: "Microsoft Teams", desc: "Search Teams channels, chats, and shared files from any matter.", badges: [{ label: "API", on: true }], logo: <svg width="42" height="42" viewBox="0 0 44 44" role="img" aria-label="Microsoft Teams"><rect x="6" y="10" width="24" height="24" rx="5" fill="#5059C9" /><circle cx="15" cy="18" r="2" fill="#fff" /><circle cx="23" cy="18" r="2" fill="#fff" /><circle cx="15" cy="26" r="2" fill="#fff" /><circle cx="23" cy="26" r="2" fill="#fff" /><path d="M30 15h6a3 3 0 0 1 3 3v12a8 8 0 0 1-8 8" fill="none" stroke="#7B83EB" strokeWidth="3.4" strokeLinecap="round" /></svg> },
  { name: "PitchBook Premium Connector", desc: "Unrivaled private capital market intelligence", badges: [{ label: "MCP", on: true }], logo: <svg width="43" height="39" viewBox="0 0 44 44" role="img" aria-label="PitchBook"><path d="M9.2 37.2C9.2 21.4 17.4 11 31.4 7.2c-1 11-6.2 19.2-14 23.8l-8.2 6.2z" fill="#24547A" /><path d="M20.4 39c1.6-7.4 6.6-12.6 14.2-14.2-1.2 8.6-6.4 14-14.2 14.2z" fill="#24547A" /></svg> },
  { name: "Intralinks", desc: "Connect Harvey to Intralinks DealCentre.", badges: [{ label: "MCP", on: true }], logo: <svg width="42" height="42" viewBox="0 0 44 44" role="img" aria-label="Intralinks"><rect x="19.8" y="5.6" width="5.4" height="21" fill="#3579B5" /><text x="18.6" y="23.4" textAnchor="end" fontSize="12.2" fontWeight="600" fill="#3579B5">ss</text><text x="22.5" y="23.4" textAnchor="middle" fontSize="12.2" fontWeight="600" fill="#fff">&amp;</text><text x="26.4" y="23.4" textAnchor="start" fontSize="12.2" fontWeight="600" fill="#3579B5">C</text><text x="22.5" y="34.6" textAnchor="middle" fontSize="6.4" fill="#8A8A88" letterSpacing=".1">Intralinks</text></svg> },
  { name: "Ansarada", desc: "Import diligence documents from your Ansarada data rooms into Vault and threads.", badges: [{ label: "API", on: true }], logo: <svg width="42" height="42" viewBox="0 0 44 44" role="img" aria-label="Ansarada"><rect x="4" y="4" width="36" height="36" rx="8" fill="#F5A623" /><path d="M12 30 22 11l10 19h-5l-5-10-5 10z" fill="#fff" /></svg> },
  { name: "NetDocuments", desc: "Select and import up to 200 documents at a time into a Vault, with client-matter aware walls.", badges: [{ label: "API", on: true }], logo: <svg width="41" height="41" viewBox="0 0 44 44" role="img" aria-label="NetDocuments"><rect x="6" y="6" width="32" height="32" fill="#3471DA" /><text x="22.4" y="30.2" textAnchor="middle" fontSize="18.6" fontWeight="600" fill="#fff">nd</text></svg> },
];

export default function ConnectorsPage() {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");
  const [liveStatus, setLiveStatus] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    fetch("/api/admin/connectors", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.connectors) return;
        const map: Record<string, boolean> = {};
        for (const c of data.connectors as Array<{ name: string; enabled: boolean }>) {
          map[c.name.toLowerCase()] = c.enabled;
        }
        setLiveStatus(map);
      })
      .catch(() => {});
  }, []);

  const filteredConnectors = connectors
    .map((c) => {
      const key = c.name.toLowerCase();
      const hasLive = key in liveStatus;
      return {
        ...c,
        notConnected: hasLive ? !liveStatus[key] : false,
      };
    })
    .filter((c) =>
      `${c.name} ${c.desc}`.toLowerCase().includes(search.trim().toLowerCase()),
    );
  return (
    <div className="app flex h-screen overflow-hidden">
      <aside className="rail w-[93px] shrink-0 bg-rail flex flex-col items-center p-[30px]_0_[19px]">
        <button onClick={() => router.back()} className="rail-btn w-[40px] h-[40px] rounded-12 flex items-center justify-center text-rail-icon hover:bg-rail-hover-bg hover:text-rail-hover-text" aria-label="Back">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12H4.6" /><path d="M10.4 5.8 4.2 12l6.2 6.2" /></svg>
        </button>
        <button className="rail-btn panel w-[40px] h-[40px] rounded-12 flex items-center justify-center bg-rail-bg text-rail-text mt-7 hover:bg-rail-hover-alt" aria-label="Toggle sidebar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><rect x="3.4" y="4.4" width="17.2" height="15.2" rx="3.2" /><path d="M15.2 4.4v15.2" strokeWidth="1.5" /><path d="M15.9 5.1h3.6a2.5 2.5 0 0 1 2.5 2.5v8.8a2.5 2.5 0 0 1-2.5 2.5h-3.6z" fill="currentColor" stroke="none" opacity=".55" /></svg>
        </button>
        <nav className="rail-nav flex flex-col gap-1.5 mt-29">
          {[
            { label: "Home", d: "M4 10.6 12 4l8 6.6v7.2a2 2 0 0 1-2 2h-3.4v-4.9a2.6 2.6 0 0 0-5.2 0v4.9H6a2 2 0 0 1-2-2z" },
            { label: "Users", d: "M3.4 19.4c0-3.1 2.5-5.4 5.6-5.4s5.6 2.3 5.6 5.4M16.8 8.2r2.4M16.4 13.9c2.4.2 4.2 2.2 4.2 4.9" },
            { label: "Connectors", active: true, d: "M8 9.2r2.5M10.5 9.2H20M4 15.2h9.5M16 15.2r2.5" },
            { label: "Insights", d: "M4.2 4v15.8h15.6M7.6 14.6l3.6-4.2 2.6 2.2 4.4-5" },
            { label: "Documents", d: "M5.4 3.4h13.2v17.2l-2.2-1.4-2.2 1.4-2.2-1.4-2.2 1.4-2.2-1.4-2.2 1.4zM8.6 8.2h6.8M8.6 12h6.8" },
            { label: "Settings", d: "M14.4 6.4a4.4 4.4 0 0 0 5.6 5.6l-8.2 8.2a2.9 2.9 0 0 1-4.1-4.1zM17.2 3.6a4.4 4.4 0 0 0-2.8 2.8" },
          ].map((item) => (
            <button key={item.label} className={`rail-btn w-[40px] h-[40px] rounded-12 flex items-center justify-center text-rail-icon hover:bg-rail-hover-bg hover:text-rail-hover-text ${item.active ? "bg-rail-active-bg text-rail-active-text" : ""}`} aria-label={item.label}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={item.label === "Connectors" ? "1.8" : "1.7"} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: item.d }} />
            </button>
          ))}
        </nav>
        <div className="rail-foot mt-auto">
          <button className="rail-btn w-[40px] h-[40px] rounded-12 flex items-center justify-center text-rail-icon hover:bg-rail-hover-bg hover:text-rail-hover-text" aria-label="Help">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="8.6" /><path d="M9.9 9.6a2.2 2.2 0 1 1 3 2.1c-.6.3-.9.8-.9 1.5" /><circle cx="12" cy="16.6" r="0.9" fill="currentColor" stroke="none" /></svg>
          </button>
        </div>
      </aside>

      <main className="content flex-1 min-w-0 overflow-y-auto p-[31px]_[42px]_[40px]">
        <h1 className="m-0 font-serif font-normal text-[38.7px] leading-[1.15] tracking-[0.002em] text-ink2">Connectors</h1>
        <p className="sub m-0 text-[16.5px] leading-[1.45] tracking-[-0.004em] text-muted2">
          Configure the connectors your users can access in Harvey. Adding a connector makes it available for selected users in your workspace.{" "}
          <a href="#" className="text-muted2 underline underline-offset-2">Learn more</a>
        </p>

        <div className="controls flex items-center justify-between mt-40">
          <div className="seg flex h-[40px] bg-rail-segment-bg rounded-10 overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`w-[46px] h-[40px] flex items-center justify-center ${
                viewMode === "list"
                  ? "bg-[#fff] rounded-10 text-[#22201E] shadow-[0_1px_2px_rgba(20,18,16,.10)]"
                  : "text-avatar-text"
              }`}
              aria-label="List view"
              aria-pressed={viewMode === "list"}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><circle cx="5.2" cy="7" r="1.1" fill="currentColor" stroke="none" /><circle cx="5.2" cy="12" r="1.1" fill="currentColor" stroke="none" /><circle cx="5.2" cy="17" r="1.1" fill="currentColor" stroke="none" /><path d="M9.4 7h9.4M9.4 12h9.4M9.4 17h9.4" /></svg>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`w-[40px] h-[40px] flex items-center justify-center ${
                viewMode === "grid"
                  ? "bg-[#fff] rounded-10 text-[#22201E] shadow-[0_1px_2px_rgba(20,18,16,.10)]"
                  : "text-avatar-text"
              }`}
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round"><rect x="4" y="4" width="6.4" height="6.4" rx="1.4" /><rect x="13.6" y="4" width="6.4" height="6.4" rx="1.4" /><rect x="4" y="13.6" width="6.4" height="6.4" rx="1.4" /><rect x="13.6" y="13.6" width="6.4" height="6.4" rx="1.4" /></svg>
            </button>
          </div>
          <label className="search flex items-center gap-15 w-[309px] h-[40px] px-14 bg-[#fff] border border-[#E9E9E7] rounded-10 text-[#676662] focus-within:border-[#D6D5D2]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className="text-rail-search-icon shrink-0"><circle cx="10.6" cy="10.6" r="6.4" /><path d="M15.4 15.4 20 20" /></svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              aria-label="Search connectors"
              className="flex-1 min-w-0 border-0 outline-none bg-transparent font-sans text-[17px] tracking-[-0.006em] text-ink"
            />
          </label>
        </div>

        <div className={viewMode === "grid" ? "grid grid-cols-3 gap-20 mt-20" : "flex flex-col gap-12 mt-20"}>
          {filteredConnectors.map((c) => (
            <article key={c.name} className="card flex gap-22 p-[21px_21px_22px] bg-white border border-line rounded-12 text-left hover:border-scrollbar-thumb transition-colors duration-120">
              <div className="logo w-[76px] h-[76px] shrink-0 rounded-16 bg-tile flex items-center justify-center">{c.logo}</div>
              <div className="body flex-1 min-w-0 flex flex-col">
                <h2 className="m-0 text-[19.5px] font-medium leading-[1.26] tracking-[-0.011em] text-ink">{c.name}</h2>
                <p className="mt-7 mb-16 text-[14.25px] leading-21 tracking-[-0.004em] text-muted">{c.desc}</p>
                <div className="foot mt-auto pt-12 border-t border-divider flex items-center justify-between gap-12">
                  <div className="badges flex items-center gap-30">
                    {c.badges.map((b) => (
                      <span key={b.label} className={`badge flex items-center gap-6 font-sans text-[14px] font-medium tracking-[-0.004em] ${b.on ? "text-ink" : "text-meta badge.off"}`}>
                        <span className={`dot w-[7px] h-[7px] rounded-full shrink-0 ${b.on ? "bg-green-rail" : "w-[9px] h-[9px] bg-none border-[1.3px] border-line mx-[-1px]"}`} />
                        {b.label}
                      </span>
                    ))}
                    {c.notConnected && <span className="notconn text-[14.5px] tracking-[-0.004em] text-meta">Not connected</span>}
                  </div>
                  {c.notConnected ? (
                    <Link href={`/connectors/${c.name.toLowerCase().replace(/\s+/g, "-")}`}>
                      <button className="add flex items-center gap-9 h-[40px] px-18 bg-[#fff] border border-line rounded-10 font-sans text-[15.5px] font-medium tracking-[-0.006em] text-[#202020] hover:bg-[#FAFAF9] hover:border-scrollbar-thumb">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>Add
                      </button>
                    </Link>
                  ) : (
                    <Link href={`/connectors/${c.name.toLowerCase().replace(/\s+/g, "-")}`}>
                      <button className="go w-[31px] h-[31px] shrink-0 rounded-8 flex items-center justify-center bg-[#fff] border border-line text-[#474747] hover:bg-[#FAFAF9] hover:border-scrollbar-thumb" aria-label={`Open ${c.name}`}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.6 5.4 16.2 12l-6.6 6.6" /></svg>
                      </button>
                    </Link>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
