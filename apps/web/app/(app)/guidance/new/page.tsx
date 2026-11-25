"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@harvey/ui";

const items = [
  { title: "Use the firm's defined terms", scope: "Everyone", body: "Repeat the defined term exactly as it appears in the agreement, including capitalisation. Never invent a shorthand.", avatar: "MT", updated: "2 days ago", on: true },
  { title: "No headings in client emails", scope: "Everyone", body: "Write client updates as continuous prose with a short subject line. Avoid bullet lists unless the client asks for them.", avatar: "AK", updated: "5 days ago", on: true },
  { title: "Keep paragraphs under 120 words", scope: "M&A group", body: "Long paragraphs get skipped. Split at the point where the reader needs a breath.", avatar: "RS", updated: "2 weeks ago", on: false },
];

export default function GuidanceNewPage() {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [scope, setScope] = React.useState("everyone");

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">
            Add guidance
          </h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">
            Add a rule that Harvey follows when drafting, reviewing and answering. Guidance is applied silently.
          </p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <Button variant="ghost" size="md" onClick={() => router.push("/guidance")} className="h-[30px] px-12 rounded-6 font-sans text-[12.5px] font-medium whitespace-nowrap border border-line bg-white hover:bg-[#FCFCFB] hover:border-[#E2E1DE]">
            Cancel
          </Button>
        </div>
      </div>

      <div className="mt-34 max-w-[620px]">
        <div className="field mb-18">
          <label htmlFor="title" className="block text-[12px] font-medium text-ink2 mb-6">Guidance title</label>
          <input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Cite the page for every factual statement"
            className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none"
          />
        </div>

        <div className="field mb-18">
          <label htmlFor="desc" className="block text-[12px] font-medium text-ink2 mb-6">Rule description</label>
          <textarea
            id="desc"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Describe what Harvey should do..."
            className="w-full border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none p-[10px_11px] leading-[1.62] resize-vertical min-h-[120px]"
          />
        </div>

        <div className="field mb-18">
          <label htmlFor="scope" className="block text-[12px] font-medium text-ink2 mb-6">Applies to</label>
          <select
            id="scope"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="w-full h-[34px] px-11 border border-[#E3E2DF] rounded-8 bg-white font-sans text-[13px] outline-none appearance-none"
          >
            <option value="everyone">Everyone in the workspace</option>
            <option value="group">Specific group</option>
            <option value="matter">Specific matter</option>
          </select>
        </div>

        <div className="mt-24 border-t border-[#F3F2F0] pt-16">
          <p className="text-[11.5px] text-faint">
            Guidance is applied silently. Harvey follows these instructions without mentioning them in answers.
          </p>
        </div>

        <div className="flex items-center justify-between mt-24">
          <Button variant="ghost" size="md" onClick={() => router.push("/guidance")} className="w-[120px]">
            Cancel
          </Button>
          <Button variant="dark" size="md" className="w-[120px]" disabled={!title || !desc}>
            Add guidance
          </Button>
        </div>
      </div>

      <div className="mt-34 border border-line rounded-10 overflow-hidden">
        <div className="thead grid grid-cols-[26px_3fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[38px] bg-card border-b border-line text-[11px] text-faint font-medium">
          <span></span>
          <span>Guidance</span>
          <span>Scope</span>
          <span>Updated</span>
          <span></span>
        </div>
        {items.map((r) => (
          <div key={r.title} className="drow grid grid-cols-[26px_3fr_1fr_1fr_26px] items-center gap-12 px-[14px] h-[46px] border-b border-[#F4F3F1] text-[12.5px] text-ink2 hover:bg-[#FCFCFB]">
            <span className="chk w-[14px] h-[14px] border border-[#D9D8D5] rounded-4 block" />
            <span className="dname flex items-center gap-9 text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">{r.title}</span>
            <span className="sc text-meta text-[12px]">{r.scope}</span>
            <span className="up text-meta text-[12px]">{r.avatar}</span>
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
