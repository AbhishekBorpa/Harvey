"use client";

import * as React from "react";
import { Button } from "@harvey/ui";
import { Pill } from "@harvey/ui";

const edits: { author: string; time: string; change: string; type: string }[] = [];

export default function DraftEditorPage({ params }: { params: Promise<{ draftId: string }> }) {
  const resolved = React.use(params);
  const draftId = resolved.draftId;
  const [title, setTitle] = React.useState("Draft");
  const [draftText, setDraftText] = React.useState("");
  const [status, setStatus] = React.useState<string | null>(null);

  React.useEffect(() => {
    Promise.all([
      fetch(`/api/documents/${draftId}`, { credentials: "include" }).then((response) => response.json()),
      fetch(`/api/documents/${draftId}/versions`, { credentials: "include" }).then((response) => response.json()),
    ]).then(([documentData, versionData]) => {
      if (documentData.document?.name) setTitle(documentData.document.name);
      const latest = versionData.versions?.slice(-1)[0];
      if (latest?.extractedText) setDraftText(latest.extractedText);
      else setDraftText("");
    }).catch(() => {});
  }, [draftId]);

  const saveVersion = async () => {
    if (!draftText.trim()) {
      setStatus("Draft is empty.");
      return;
    }
    setStatus("Saving…");
    const response = await fetch(`/api/documents/${draftId}/versions`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content_text: draftText, name: title }),
    });
    const data = await response.json();
    setStatus(response.ok ? `Saved version ${data.version?.version ?? ""}` : data.error?.message ?? "Save failed");
  };
  return (
    <main className="main flex-1 min-w-0 flex h-screen overflow-hidden">
      <div className="editor-header flex-shrink-0 h-[52px] flex items-center justify-between px-26 border-b border-line">
        <div>
          <span className="text-[13px] font-medium text-ink">{title}</span>
          <Pill variant="green" className="mt-2 inline-flex items-center gap-5 h-[20px] px-7 rounded-5 bg-green-pill-bg border-green-pill-border font-sans text-[11px] font-medium text-green">
            <span className="i w-[5px] h-[5px] rounded-full bg-green" />
            Tracked changes on
          </Pill>
        </div>
        <div className="flex items-center gap-8">
          <Button variant="ghost" size="sm" className="h-[32px] px-12 rounded-6 font-sans text-[13.5px] text-ink border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border">
            Accept all
          </Button>
          <Button variant="ghost" size="sm" className="h-[32px] px-12 rounded-6 font-sans text-[13.5px] text-ink border border-line bg-white hover:bg-hover-ghost-bg hover:border-hover-ghost-border">
            Reject all
          </Button>
          <Button variant="dark" size="sm" onClick={saveVersion} className="h-[32px] px-12 rounded-6 font-sans text-[12.5px] font-medium">
            Save version
          </Button>
        </div>
      </div>

      <div className="editor-body flex-1 min-h-0 flex overflow-hidden">
        <div className="doc-view flex-1 min-w-0 flex flex-col border-r border-line">
          <div className="toolbar flex-shrink-0 h-[40px] flex items-center justify-between px-16 border-b border-line">
            <div className="flex items-center gap-8">
              <span className="text-[11px] text-faint">Page 1 of 4</span>
              <span className="w-[1px] h-[12px] bg-[#ECEBE9] mx-4" />
              <span className="text-[11px] text-faint">1,240 words</span>
            </div>
            <div className="flex items-center gap-6">
              <Button variant="ghost" size="sm" className="h-[28px] px-8 text-[11.5px]">
                Comment
              </Button>
              <Button variant="ghost" size="sm" className="h-[28px] px-8 text-[11.5px]">
                Compare
              </Button>
            </div>
          </div>
          <div className="doc-content flex-1 min-h-0 overflow-y-auto p-32">
            <div className="doc max-w-none">
              <textarea
                value={draftText}
                onChange={(event) => setDraftText(event.target.value)}
                className="min-h-[520px] w-full resize-y border-0 bg-transparent font-sans text-[13.5px] leading-[1.6] text-[#22201D] outline-none"
                aria-label="Draft text"
              />
              {status && <p className="mt-12 text-[11.5px] text-meta">{status}</p>}
            </div>
          </div>
        </div>

        <div className="changes-panel w-[340px] shrink-0 flex flex-col border-l border-line bg-white">
          <div className="panel-header flex-shrink-0 h-[40px] flex items-center justify-between px-16 border-b border-line">
            <span className="text-[12px] font-semibold text-ink">Changes (3)</span>
            <span className="text-[11px] text-faint">3 of 3 accepted</span>
          </div>
          <div className="changes-list flex-1 min-h-0 overflow-y-auto p-12">
            {edits.map((e) => (
              <div key={e.change} className="mb-10">
                <div className="flex items-center gap-6 mb-2">
                  <span className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${e.type === "modified" ? "bg-[#FBFDFB] text-[#4E7D68] border border-[#CFE3D6]" : e.type === "inserted" ? "bg-[#FBFDFB] text-[#4E7D68] border border-[#CFE3D6]" : "bg-[#FDF3F4] text-[#B23B3B] border border-[#F7E3E6]"}`}>
                    {e.type}
                  </span>
                  <span className="ml-auto text-[10px] text-faint">{e.time}</span>
                </div>
                <p className="text-[11.5px] leading-[1.5] text-ink2">{e.change}</p>
                <div className="flex items-center gap-4 mt-3">
                  <Button variant="ghost" size="sm" className="h-[26px] px-6 text-[11px]">
                    Accept
                  </Button>
                  <Button variant="ghost" size="sm" className="h-[26px] px-6 text-[11px]">
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="panel-footer flex-shrink-0 border-t border-line p-12">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-faint">All changes reviewed</span>
              <Button variant="dark" size="sm" className="h-[28px] px-10 text-[11.5px]">
                Apply to document
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
