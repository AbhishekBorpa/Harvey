"use client";

import { useState } from "react";
import Link from "next/link";
import { Notice } from "@/components/owner/notice";
import { OverflowMenu } from "@/components/owner/overflow-menu";
import { ReasonDialog } from "@/components/owner/reason-dialog";
import { StatusPill } from "@/components/owner/status-pill";
import { ToggleSwitch } from "@/components/owner/toggle-switch";
import type { ModelRow } from "@/lib/owner/types";

type Pending = { model: ModelRow; kind: "toggle" | "deprecate" } | null;

const statusTone = {
  ga: { label: "GA", tone: "green" as const },
  preview: { label: "Preview", tone: "amber" as const },
  deprecated: { label: "Deprecated", tone: "red" as const },
};

export function ModelsTable({ initialRows = [] }: { initialRows?: ModelRow[] }) {
  const [rows, setRows] = useState(initialRows);
  const [pending, setPending] = useState<Pending>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  const target = pending;

  return (
    <>
      <div className="ad-filter-bar">
        <Link href="/models/routing" className="ad-link text-[12.5px]">
          Routing table →
        </Link>
        <span className="text-[11.5px] text-meta">
          Kill switches are runtime flags — no deploy required.
        </span>
      </div>

      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Model</th>
              <th className="ad-th">Provider</th>
              <th className="ad-th">Context</th>
              <th className="ad-th ad-th-num">Cost / 1k in</th>
              <th className="ad-th ad-th-num">Cost / 1k out</th>
              <th className="ad-th">Latency</th>
              <th className="ad-th">Status</th>
              <th className="ad-th">Enabled</th>
              <th className="ad-th"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((model) => (
              <tr key={model.id} className="ad-tr">
                <td className="ad-td"><span className="ad-identity">{model.name}</span><div className="ad-meta-line">{model.id}</div></td>
                <td className="ad-td">{model.provider}</td>
                <td className="ad-td ad-th-num">{model.context}</td>
                <td className="ad-td ad-th-num">${model.costIn.toFixed(2)}</td>
                <td className="ad-td ad-th-num">${model.costOut.toFixed(2)}</td>
                <td className="ad-td">{model.latencyClass}</td>
                <td className="ad-td">
                  <StatusPill label={statusTone[model.status].label} tone={statusTone[model.status].tone} />
                </td>
                <td className="ad-td">
                  <ToggleSwitch
                    checked={model.enabled}
                    label={`${model.enabled ? "Disable" : "Enable"} ${model.name}`}
                    onChange={() => setPending({ model, kind: "toggle" })}
                  />
                </td>
                <td className="ad-td">
                  <OverflowMenu
                    label={`Actions for ${model.name}`}
                    actions={[
                      {
                        label: "Mark deprecated",
                        onSelect: () => setPending({ model, kind: "deprecate" }),
                      },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ad-table-footer">
        <span>Showing {rows.length} of {rows.length} models</span>
        <span>Deprecation: mark → warn tenants → reroute → remove</span>
      </div>

      <ReasonDialog
        open={target !== null}
        onClose={() => setPending(null)}
        title={
          !target ? "" :
          target.kind === "deprecate" ? `Deprecate ${target.model.name}` :
          target.model.enabled ? `Disable ${target.model.name}` : `Enable ${target.model.name}`
        }
        description={
          !target ? "" :
          target.kind === "deprecate" ? `Mark ${target.model.name} deprecated? Tenants are warned and the routing chain must be updated before removal.` :
          target.model.enabled ? `Kill ${target.model.name} globally? Requests fall back to the next model in each routing chain immediately.` :
          `Re-enable ${target.model.name}? It becomes available to routing chains again.`
        }
        confirmLabel={!target ? "Confirm" : target.kind === "deprecate" ? "Mark deprecated" : target.model.enabled ? "Disable" : "Enable"}
        onConfirm={() => {
          if (!target) return;
          if (target.kind === "deprecate") {
            setRows((current) => current.map((row) => row.id === target.model.id ? { ...row, status: "deprecated", enabled: false } : row));
            announce(`${target.model.name} marked deprecated. Tenant warning queued.`);
          } else {
            setRows((current) => current.map((row) => row.id === target.model.id ? { ...row, enabled: !row.enabled } : row));
            announce(`${target.model.name} ${target.model.enabled ? "disabled" : "enabled"}. Audit event recorded.`);
          }
        }}
      />

      <Notice message={notice} />
    </>
  );
}
