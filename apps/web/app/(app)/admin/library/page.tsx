"use client";

import * as React from "react";

type GuidanceRule = { id: string; title: string; body: string; enabled: boolean; createdAt: string };
type LibraryItem = { id: string; kind: string; title: string; body: string; createdAt: string };

export default function AdminLibraryPage() {
  const [rules, setRules] = React.useState<GuidanceRule[]>([]);
  const [items, setItems] = React.useState<LibraryItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([
      fetch("/api/guidance", { credentials: "include" }).then((r) => r.json()).catch(() => ({})),
      fetch("/api/library", { credentials: "include" }).then((r) => r.json()).catch(() => ({})),
    ]).then(([g, l]) => {
      setRules(g.rules ?? []);
      setItems(l.items ?? []);
    }).finally(() => setLoading(false));
  }, []);

  const counts = items.reduce<Record<string, number>>((acc, item) => {
    acc[item.kind] = (acc[item.kind] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <main className="main flex-1 min-w-0 flex flex-col overflow-y-auto p-[48px_47px_40px_32px]">
      <div className="head flex items-flex-start gap-20">
        <div>
          <h1 className="m-0 text-[26.5px] font-semibold tracking-[-0.022em] leading-[1.2] text-ink">Library &amp; guidance</h1>
          <p className="mt-8 text-[13.5px] tracking-[-0.005em] text-meta">What the firm publishes, and the rules Harvey follows without being asked.</p>
        </div>
        <div className="hacts ml-auto flex items-center gap-8">
          <button className="flex items-center gap-6 h-[30px] px-12 border border-line rounded-6 font-sans text-[12.5px] font-medium text-ink bg-white hover:bg-card">Change history</button>
          <button className="flex items-center gap-6 h-[30px] px-12 bg-ink text-white rounded-6 font-sans text-[12.5px] font-medium hover:bg-hover-dark">Add guidance</button>
        </div>
      </div>

      <div className="flex gap-20 mt-22 items-start">
        <div className="flex-1 min-w-0">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Guidance rules <span className="text-[11px] text-faint font-normal ml-2">{rules.filter((r) => r.enabled).length} live</span></h2>
            <div className="p-0">
              {loading && <p className="px-16 py-12 text-[12.5px] text-meta">Loading…</p>}
              {!loading && rules.length === 0 && <p className="px-16 py-12 text-[12.5px] text-meta">No guidance rules yet.</p>}
              {rules.map((r) => (
                <div key={r.id} className="flex items-center gap-12 px-16 py-[13px] border-b border-hover-card last:border-b-0">
                  <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{r.title}</b><p className="m-[3px_0_0] text-[11.5px] text-meta">{r.body}</p></div>
                  <span className={`w-[34px] h-[20px] rounded-full relative flex-0-0-34 ${r.enabled ? "bg-green" : "bg-toggle-off"}`}>
                    <span className={`absolute top-[2px] w-[16px] h-[16px] rounded-full bg-white shadow ${r.enabled ? "left-[16px]" : "left-[2px]"}`} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Library items <span className="text-[11px] text-faint font-normal ml-2">{items.length}</span></h2>
            <div className="p-0">
              {loading && <p className="px-16 py-12 text-[12.5px] text-meta">Loading…</p>}
              {!loading && items.length === 0 && <p className="px-16 py-12 text-[12.5px] text-meta">No library items yet.</p>}
              {items.map((item) => (
                <div key={item.id} className="flex items-center gap-12 px-16 py-[13px] border-b border-hover-card last:border-b-0">
                  <div className="flex-1 min-w-0"><b className="block text-[12.5px] font-medium text-ink">{item.title}</b><p className="m-[3px_0_0] text-[11.5px] text-meta">{item.kind} · {item.body}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="w-[316px] flex-0-0-316">
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Published library</h2>
            <div className="p-[15px_16px]">
              {(Object.keys(counts).length ? Object.entries(counts) : [["Prompts", 0], ["Playbooks", 0], ["Templates", 0], ["Workflows", 0], ["Agents", 0]]).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-12 text-[12px] text-meta py-[6px] border-t border-divider-kv first:border-t-0"><span className="capitalize">{k}s</span><b className="text-ink font-medium text-right">{v}</b></div>
              ))}
            </div>
          </div>
          <div className="border border-line rounded-10 overflow-hidden mb-16">
            <h2 className="m-0 px-16 py-[13px] text-[12.5px] font-semibold border-b border-line bg-card">Publishing rule</h2>
            <div className="p-[15px_16px]"><p className="m-0 text-[11.5px] text-meta leading-[1.5]">Members can share inside their group. Firm-wide publishing needs a Group Lead, and an agent must pass its eval set first.</p></div>
          </div>
        </div>
      </div>
    </main>
  );
}