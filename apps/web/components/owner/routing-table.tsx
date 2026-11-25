"use client";

import { useState } from "react";
import { Button, Dialog } from "@harvey/ui";
import { Notice } from "@/components/owner/notice";
import type { RoutingRule } from "@/lib/owner/types";

export function RoutingTable({ initialRules = [] }: { initialRules?: RoutingRule[] }) {
  const [rules, setRules] = useState(initialRules);
  const [editing, setEditing] = useState<RoutingRule | null>(null);
  const [chain, setChain] = useState("");
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  function open(rule: RoutingRule) {
    setEditing(rule);
    setChain(rule.chain.join(", "));
    setReason("");
  }

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 4000);
  }

  return (
    <>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Task</th>
              <th className="ad-th">Ordered fallback chain</th>
              <th className="ad-th">Updated by</th>
              <th className="ad-th">Updated</th>
              <th className="ad-th"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => (
              <tr className="ad-tr" key={rule.id}>
                <td className="ad-td"><span className="ad-identity">{rule.task}</span><div className="ad-meta-line">{rule.id}</div></td>
                <td className="ad-td">
                  <span className="flex items-center gap-6">
                    {rule.chain.map((model, index) => (
                      <span key={model} className="flex items-center gap-6">
                        {index > 0 && <span className="text-faint">→</span>}
                        <span className="rounded-5 border border-line bg-card px-7 py-3 text-[11.5px] text-ink2">
                          {index + 1}. {model}
                        </span>
                      </span>
                    ))}
                  </span>
                </td>
                <td className="ad-td">Owner console</td>
                <td className="ad-td">Live</td>
                <td className="ad-td">
                  <button type="button" onClick={() => open(rule)} className="ad-link text-[12px]">
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.task} routing` : "Edit routing"}
        width={520}
      >
        <p className="mb-16 text-[12.5px] text-ink2">
          Ordered fallback chain. The first enabled model handles the task;
          each subsequent model is tried on failure.
        </p>
        <label className="ad-field-label" htmlFor="routing-chain">
          Chain (comma separated)
        </label>
        <input
          id="routing-chain"
          className="ad-field"
          value={chain}
          onChange={(event) => setChain(event.target.value)}
        />
        <div className="mt-16">
          <label className="ad-field-label" htmlFor="routing-reason">Reason <span className="text-red">*</span></label>
          <textarea
            id="routing-reason"
            className="ad-field h-72 resize-none py-8"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Why is this chain changing?"
          />
        </div>
        <div className="mt-20 flex justify-end gap-8 border-t border-line pt-16">
          <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
          <Button
            variant="dark"
            disabled={!chain.trim() || !reason.trim()}
            onClick={async () => {
              if (!editing) return;
              const nextChain = chain.split(",").map((item) => item.trim()).filter(Boolean);
              const res = await fetch("/api/admin-platform/routing", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: editing.id, chain: nextChain, reason: reason.trim() }),
              });
              if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                announce(err.error?.message ?? "Failed to update routing chain");
                return;
              }
              setRules((current) => current.map((rule) => rule.id === editing.id
                ? { ...rule, chain: nextChain, updatedBy: "ops@harvey", updatedAt: new Date().toISOString().slice(0, 10) }
                : rule));
              announce(`${editing.task} routing updated. Audit event recorded.`);
              setEditing(null);
            }}
          >
            Save chain
          </Button>
        </div>
      </Dialog>

      <Notice message={notice} />
    </>
  );
}