"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@harvey/ui";
import { Notice } from "@/components/owner/notice";
import { OverflowMenu } from "@/components/owner/overflow-menu";
import { ReasonDialog } from "@/components/owner/reason-dialog";
import { StatusPill } from "@/components/owner/status-pill";
import { ToggleSwitch } from "@/components/owner/toggle-switch";
import { formatDateTime } from "@/lib/owner/format";
import type { FailedRun } from "@/lib/owner/types";

type Pending = { kind: "retry" | "notify" | "banner" | "pause" | "drain"; run?: FailedRun } | null;

export function ReliabilityPanel({ initialFailedRuns = [], initialModelDown = 0 }: { initialFailedRuns?: FailedRun[]; initialModelDown?: number }) {
  const [banner, setBanner] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  const modelDown = initialModelDown;

  return (
    <>
      <div className="ad-columns">
        <section>
          <h2 className="ad-section-head mt-0">Failed runs</h2>
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr>
                  <th className="ad-th">Run</th>
                  <th className="ad-th">Tenant</th>
                  <th className="ad-th">Kind</th>
                  <th className="ad-th">Error</th>
                  <th className="ad-th">When</th>
                  <th className="ad-th"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {initialFailedRuns.map((run) => (
                  <tr className="ad-tr" key={run.id}>
                    <td className="ad-td"><span className="ad-identity">{run.name}</span><div className="ad-meta-line ad-code">{run.id}</div></td>
                    <td className="ad-td">{run.tenant}</td>
                    <td className="ad-td">{run.kind}</td>
                    <td className="ad-td ad-code">{run.error}</td>
                    <td className="ad-td">{formatDateTime(run.failedAt)}</td>
                    <td className="ad-td">
                      <OverflowMenu label={`Actions for ${run.id}`} actions={[
                        { label: "Retry run", onSelect: () => setPending({ kind: "retry", run }) },
                        { label: "Notify tenant admin", onSelect: () => setPending({ kind: "notify", run }) },
                      ]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ad-table-footer">
            <span>Showing {initialFailedRuns.length} of {initialFailedRuns.length} failed runs</span>
            <span>Errors are codes only — no document content</span>
          </div>
        </section>

        <aside aria-label="Incident controls">
          <div className="ad-kv-card">
            <h3 className="ad-kv-title">Incident mode · INC-204</h3>
            <div className="ad-kv-row">
              <span className="ad-kv-key">Banner to all tenants</span>
              <span className="ad-kv-value"><ToggleSwitch checked={banner} onChange={() => setPending({ kind: "banner" })} label="Toggle banner to all tenants" /></span>
            </div>
            <div className="ad-kv-row">
              <span className="ad-kv-key">Pause new runs</span>
              <span className="ad-kv-value"><ToggleSwitch checked={paused} onChange={() => setPending({ kind: "pause" })} label="Toggle pause new runs" /></span>
            </div>
            <div className="ad-kv-row">
              <span className="ad-kv-key">Models disabled</span>
              <span className="ad-kv-value">{modelDown}</span>
            </div>
            <div className="mt-16 flex flex-col items-start gap-8">
              <Link href="/models" className="ad-link text-[12px]">Model kill switches →</Link>
              <Link href="/connectors" className="ad-link text-[12px]">Global connector disable →</Link>
              <Button variant="ghost" size="sm" onClick={() => setPending({ kind: "drain" })}>
                Drain queue
              </Button>
            </div>
          </div>

          <div className="ad-kv-card">
            <h3 className="ad-kv-title">Eval health</h3>
            {[
              { area: "Contract review", delta: "+1.2", ok: true },
              { area: "Due diligence", delta: "−0.4", ok: true },
              { area: "Regulatory", delta: "+0.8", ok: true },
              { area: "Litigation", delta: "−2.1", ok: false },
            ].map((item) => (
              <div className="ad-kv-row" key={item.area}>
                <span className="ad-kv-key">{item.area}</span>
                <span className="ad-kv-value">
                  <StatusPill label={`${item.delta} vs last`} tone={item.ok ? "green" : "red"} />
                </span>
              </div>
            ))}
            <p className="mt-12 text-[11.5px] text-meta">
              Release gating: litigation delta is below threshold — next release
              is held for that practice area.
            </p>
          </div>
        </aside>
      </div>

      <ReasonDialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={
          pending?.kind === "retry" ? "Retry failed run"
            : pending?.kind === "notify" ? "Notify tenant admin"
              : pending?.kind === "banner" ? "Banner to all tenants"
                : pending?.kind === "pause" ? "Pause new runs"
                  : "Drain queue"
        }
        description={
          pending?.kind === "retry" ? `Retry ${pending.run?.id}? It runs as the user who originally triggered it.`
            : pending?.kind === "notify" ? `Notify the admin of ${pending.run?.tenant} about ${pending.run?.id}?`
              : pending?.kind === "banner" ? `${banner ? "Remove" : "Show"} the incident banner in every tenant console.`
                : pending?.kind === "pause" ? `${paused ? "Resume" : "Pause"} all new runs across tenants.`
                  : "Drain the current queue? Pending jobs are cancelled; no new jobs are accepted."
        }
        confirmLabel="Confirm"
        onConfirm={() => {
          if (!pending) return;
          if (pending.kind === "banner") setBanner((value) => !value);
          if (pending.kind === "pause") setPaused((value) => !value);
          announce("Incident action recorded with reason and trace id.");
        }}
      />

      <Notice message={notice} />
    </>
  );
}