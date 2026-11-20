"use client";

import * as React from "react";

export default function ReviewTablePage({ params }: { params: Promise<{ tableId: string }> }) {
  const resolved = React.use(params);
  const tableId = resolved.tableId;
  const [title, setTitle] = React.useState("Review table");
  const [tableRows, setTableRows] = React.useState<Array<Record<string, unknown>>>([]);
  const [tableColumns, setTableColumns] = React.useState<Array<{ name?: string }>>([]);
  React.useEffect(() => {
    fetch(`/api/review-tables/${tableId}`, { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error?.message || "Failed");
        setTitle(data.table?.name ?? "Review table");
        setTableColumns(Array.isArray(data.table?.columns) ? data.table.columns : []);
        setTableRows(Array.isArray(data.table?.rows) ? data.table.rows : []);
      })
      .catch(() => {});
  }, [tableId]);
  return (
    <div className="connector-rail sheet fixed inset-0 z-50 flex flex-col overflow-hidden">
      <div className="topbar flex-shrink-0 h-[50px] flex items-center gap-10 px-20">
        <span className="title text-[12.5px] font-serif font-normal text-ink2">{title}</span>
        <button
          onClick={async () => {
            const nextTitle = window.prompt("Rename review table", title);
            if (!nextTitle?.trim()) return;
            await fetch(`/api/review-tables/${tableId}`, {
              method: "PATCH",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name: nextTitle.trim() }),
            });
            setTitle(nextTitle.trim());
          }}
          className="icon-btn w-[22px] h-[22px] rounded-6 flex items-center justify-center text-rail-icon hover:bg-[#1C1A18] hover:text-[#DEDCDB]"
          aria-label="Rename"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17z" /></svg>
        </button>
        <span className="spacer flex-1" />
        <button className="pillbtn flex items-center gap-6 h-[24px] px-9 bg-tile rounded-6 font-sans text-[11.5px] font-medium tracking-[-0.006em] text-ink2 whitespace-nowrap hover:bg-[#F1EFEC]" aria-label="Settings">Settings</button>
        <button className="pillbtn flex items-center gap-6 h-[24px] px-9 bg-tile rounded-6 font-sans text-[11.5px] font-medium tracking-[-0.006em] text-ink2 whitespace-nowrap hover:bg-[#F1EFEC]" aria-label="Share">Share</button>
        <button className="pillbtn export flex items-center gap-6 h-[24px] pr-8 bg-tile rounded-6 font-sans text-[11.5px] font-medium tracking-[-0.006em] text-ink2 whitespace-nowrap hover:bg-[#F1EFEC]" aria-label="Export">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.6v10.2" /><path d="M8.2 7.4 12 3.6l3.8 3.8" /><path d="M4.4 15.4v3.2a1.8 1.8 0 0 0 1.8 1.8h11.6a1.8 1.8 0 0 0 1.8-1.8v-3.2" /></svg>Export<svg className="chev w-[10px] h-[10px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9.5 12 15.5 18 9.5" /></svg>
        </button>
        <button className="icon-btn w-[10.5px] h-[10.5px] rounded-6 flex items-center justify-center text-rail-icon hover:bg-[#1C1A18] hover:text-[#DEDCDB]" aria-label="More">
          <svg width="10.5" height="10.5" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18.5" cy="12" r="1.6" /></svg>
        </button>
        <button className="icon-btn w-[10.5px] h-[10.5px] rounded-6 flex items-center justify-center text-rail-icon hover:bg-[#1C1A18] hover:text-[#DEDCDB]" aria-label="Close">
          <svg width="10.5" height="10.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>

      <div className="toolbar flex-shrink-0 h-[50px] flex items-center gap-0 px-6 text-[12px] text-ink2">
        {["Ask Harvey", "Add files", "Auto group", "Column Builder", "Manage columns", "Templates"].map((label, i) => (
          <button key={label} className={`tool flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] hover:bg-[#F4F3F1] ${i === 0 ? "first mr-15" : ""}`}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.4 11.4a8.4 8.4 0 1 0-3.1 6.5l3.1.8-.8-3.1" />
            </svg>{label}
          </button>
        ))}
        <div className="right ml-auto flex items-center gap-2">
          <button className="tool active flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] bg-[#F4F3F1]" aria-label="Group">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6.6h9M4 12h9M4 17.4h6M17.6 5.4v13.2M14.6 15.2 17.6 18.6 20.6 15.2" /></svg>
          </button>
          <button className="tool ghost flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] text-ink2" aria-label="Sort">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h10M4 12h7M4 17h4M18.4 5.4v13.2M15.4 15.2 18.4 18.6 21.4 15.2" /></svg>
          </button>
          <button className="tool ghost flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] text-ink2 mr-6" aria-label="Filter">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3.6 5.6h16.8l-6.6 7.8v5.4l-3.6 2v-7.4z" /></svg>
          </button>
          <button className="tool ghost disp flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] text-ink2 mr-6" aria-label="Display options">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2.6 12S6 5.8 12 5.8 21.4 12 21.4 12 18 18.2 12 18.2 2.6 12 2.6 12zM12 14.2a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4" /></svg>
          </button>
          <button className="tool ghost flex items-center gap-7 h-[26px] px-9 rounded-6 whitespace-nowrap tracking-[-0.006em] text-ink2" aria-label="Toggle panel">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><rect x="3.6" y="4.6" width="16.8" height="14.8" rx="2.4" /><path d="M14.6 4.6v14.8" /></svg>
          </button>
        </div>
      </div>

      <div className="tablewrap flex-1 min-h-0 overflow-auto">
        <table className="w-full border-collapse border-spacing-0 min-w-[1306px]">
          <colgroup><col style={{ width: 41 }} /><col style={{ width: 267 }} /><col style={{ width: 250 }} /><col style={{ width: 205 }} /><col style={{ width: 249 }} /><col style={{ width: 294 }} /></colgroup>
          <thead>
            <tr>
              <th className="numcell w-[41px] sticky top-0 z-2 bg-white h-[42px] px-16 text-left text-[10.5px] font-normal text-head vertical-align-middle whitespace-nowrap border-t border-line border-b border-line"><span className="chk w-[13px] h-[13px] border border-[#D9D8D5] rounded-4 inline-block vertical-align-middle" /></th>
              {["File", ...(tableColumns.map((column) => column.name ?? "Column"))].map((col) => (
                <th key={col} className="sticky top-0 z-2 bg-white h-[42px] px-16 text-left text-[10.5px] font-normal text-head vertical-align-middle whitespace-nowrap border-t border-line border-b border-line border-l-[#F0F0F0]">
                  <div className="cellhead flex items-center gap-7">
                    <span className="lbl overflow-hidden text-overflow-ellipsis">{col}</span>
                    <span className="acts ml-auto flex items-center gap-3 text-[#8E8D89] shrink-0">
                      <button aria-label="Filter" className="w-[15px] h-[15px] rounded-4 flex items-center justify-center hover:bg-[#F4F3F1] hover:text-[#3C3B39]"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3.6 6h16.8l-6.6 7.6v5.2l-3.6 2v-7.2z" /></svg></button>
                      <button aria-label="Sort" className="w-[15px] h-[15px] rounded-4 flex items-center justify-center hover:bg-[#F4F3F1] hover:text-[#3C3B39]"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4.5v15M4 16.5 7 19.5 10 16.5M17 19.5v-15M14 7.5 17 4.5 20 7.5" /></svg></button>
                      {col !== "Date of execution" && <button aria-label="More" className="w-[15px] h-[15px] rounded-4 flex items-center justify-center hover:bg-[#F4F3F1] hover:text-[#3C3B39]"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="18.5" cy="12" r="1.7" /></svg></button>}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableRows.length === 0 ? (
              <tr>
                <td className="h-[80px] border-b border-[#EDEDED] px-16 text-[12px] text-meta" colSpan={Math.max(1, tableColumns.length + 1)}>
                  No review rows yet. Add documents or run extraction to populate this table.
                </td>
              </tr>
            ) : tableRows.map((row, i) => {
              const documentId = typeof row["documentId"] === "string" ? row["documentId"] : "";
              return (
                <tr key={documentId || i} className="hover:bg-[#FCFCFB]">
                  <td className="num text-center text-muted text-[9.5px] p-0 h-[35.5px] px-11 border-b border-[#EDEDED]">{i + 1}</td>
                  <td className="h-[35.5px] px-11 border-b border-[#EDEDED] text-[10.5px] text-cell">{documentId}</td>
                  {tableColumns.map((column, columnIndex) => {
                    const key = column.name ?? `column_${columnIndex}`;
                    const value = row[key];
                    return (
                      <td key={key} className="h-[35.5px] px-11 border-b border-[#EDEDED] text-[10.5px] text-cell">
                        {typeof value === "string" || typeof value === "number" ? String(value) : "—"}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <style jsx>{`
        .sheet {
          position: fixed; left: 6px; right: 6px; top: 20px; bottom: 0;
          background: #fff; border: 1px solid #E9E9E9; border-bottom: 0;
          border-radius: 12px 12px 0 0;
          box-shadow: 0 -1px 0 rgba(255,255,255,.6) inset, 0 12px 40px rgba(0,0,0,.45);
          display: flex; flex-direction: column; overflow: hidden;
        }
        .numcell { padding-left: 0; }
        ::-webkit-scrollbar { width: 10px; height: 10px }
        ::-webkit-scrollbar-thumb { background: #DCDBD8; border-radius: 6px; border: 3px solid #fff }
        ::-webkit-scrollbar-track { background: transparent }
      `}</style>
    </div>
  );
}
