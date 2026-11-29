"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@harvey/ui";

export type StepKind = "llm" | "tool" | "condition" | "parallel" | "loop";

export interface BuilderStep {
  id: string;
  name: string;
  kind: StepKind;
  description: string;
  tool?: string;
  conditionField?: string;
  conditionOperator?: "contains" | "not_contains" | "equals";
  conditionValue?: string;
  loopOver?: string;
  branchCount?: number;
}

function toWorkflowDefinition(steps: BuilderStep[]) {
  return {
    steps: steps.map((s) => {
      if (s.kind === "tool") {
        return { id: s.id, name: s.name, kind: "tool", tool: s.tool || "search_matter", description: s.description };
      }
      if (s.kind === "condition") {
        return {
          id: s.id,
          name: s.name,
          kind: "condition",
          if: {
            field: s.conditionField || "context",
            operator: s.conditionOperator || "contains",
            value: s.conditionValue || "",
          },
          then: [{ name: `${s.name} (then)`, description: s.description || "Execute when condition matches" }],
          else: [{ name: `${s.name} (else)`, description: "Skip or log when condition does not match" }],
        };
      }
      if (s.kind === "parallel") {
        const count = Math.max(2, Math.min(4, s.branchCount ?? 2));
        return {
          id: s.id,
          name: s.name,
          kind: "parallel",
          branches: Array.from({ length: count }, (_, idx) => [
            { name: `${s.name} branch ${idx + 1}`, description: s.description || `Parallel branch ${idx + 1}` },
          ]),
        };
      }
      if (s.kind === "loop") {
        return {
          id: s.id,
          name: s.name,
          kind: "loop",
          over: s.loopOver || "document_ids",
          step: { name: `${s.name} item`, description: s.description || "Process item" },
        };
      }
      return { id: s.id, name: s.name, kind: "llm", description: s.description };
    }),
  };
}

export function WorkflowBuilder(props: {
  workflowId?: string;
  initialName?: string;
  initialSteps?: BuilderStep[];
}) {
  const router = useRouter();
  const [name, setName] = React.useState(props.initialName ?? "Custom Legal Workflow");
  const [steps, setSteps] = React.useState<BuilderStep[]>(
    props.initialSteps ?? [
      { id: "step-1", name: "Extract key terms", kind: "llm", description: "Extract material terms with citations." },
    ],
  );
  const [saving, setSaving] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  function addStep(kind: StepKind) {
    const idx = steps.length + 1;
    setSteps((prev) => [
      ...prev,
      {
        id: `step-${Date.now()}-${idx}`,
        name: `Step ${idx} (${kind})`,
        kind,
        description: "",
        ...(kind === "tool" ? { tool: "search_matter" } : {}),
        ...(kind === "condition" ? { conditionField: "context", conditionOperator: "contains", conditionValue: "" } : {}),
        ...(kind === "loop" ? { loopOver: "document_ids" } : {}),
        ...(kind === "parallel" ? { branchCount: 2 } : {}),
      },
    ]);
  }

  function moveStep(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      if (item) copy.splice(target, 0, item);
      return copy;
    });
  }

  function updateStep(index: number, patch: Partial<BuilderStep>) {
    setSteps((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function removeStep(index: number) {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }

  async function saveWorkflow(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || steps.length === 0) return;
    setSaving(true);
    setError(null);
    setStatus(null);
    try {
      const url = props.workflowId ? `/api/workflows/${props.workflowId}` : "/api/workflows";
      const method = props.workflowId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(method === "POST" ? { "Idempotency-Key": crypto.randomUUID() } : {}),
        },
        body: JSON.stringify({
          name: name.trim(),
          definition: toWorkflowDefinition(steps),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message ?? "Failed to save workflow");
        return;
      }
      setStatus(props.workflowId ? "Workflow updated" : "Workflow published");
      const id = data.workflow?.id ?? props.workflowId;
      if (id && !props.workflowId) {
        router.push(`/workflows/${id}`);
      }
    } catch {
      setError("Failed to save workflow");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={saveWorkflow} className="mx-auto max-w-[1000px] px-4 py-8 sm:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26.5px] font-semibold tracking-[-0.02em] text-ink">
            {props.workflowId ? "Edit Workflow" : "New Workflow"}
          </h1>
          <p className="mt-1 text-[13.5px] text-meta">
            Compose LLM, tool, conditional, parallel, and loop steps.
          </p>
        </div>
        <Button type="submit" disabled={saving || !name.trim() || steps.length === 0}>
          {saving ? "Saving..." : props.workflowId ? "Save changes" : "Publish workflow"}
        </Button>
      </div>

      <div className="mb-5 rounded-[10px] border border-line bg-card p-4">
        <label className="mb-1.5 block text-[12.5px] font-semibold text-ink">Workflow name</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Workflow name" />
      </div>

      {error && (
        <div className="mb-4 rounded-[8px] border border-red bg-card px-4 py-2.5 text-[13px] text-red">{error}</div>
      )}
      {status && (
        <div className="mb-4 rounded-[8px] border border-green bg-card px-4 py-2.5 text-[13px] text-green">{status}</div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-medium text-meta">Add step:</span>
        {(["llm", "tool", "condition", "parallel", "loop"] as StepKind[]).map((kind) => (
          <Button key={kind} type="button" size="sm" variant="ghost" onClick={() => addStep(kind)}>
            + {kind}
          </Button>
        ))}
      </div>

      <div className="space-y-3">
        {steps.map((s, idx) => (
          <div key={s.id} className="rounded-[10px] border border-line bg-card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-[5px] border border-line bg-fill px-2 py-0.5 text-[11px] font-medium text-ink2">
                  {idx + 1}. {s.kind}
                </span>
                <Input
                  value={s.name}
                  onChange={(e) => updateStep(idx, { name: e.target.value })}
                  placeholder="Step name"
                  className="w-[260px]"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Button type="button" size="sm" variant="ghost" onClick={() => moveStep(idx, -1)} disabled={idx === 0}>
                  Up
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => moveStep(idx, 1)} disabled={idx === steps.length - 1}>
                  Down
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => removeStep(idx)} disabled={steps.length <= 1}>
                  Remove
                </Button>
              </div>
            </div>

            <Input
              value={s.description}
              onChange={(e) => updateStep(idx, { description: e.target.value })}
              placeholder="Step instructions or description"
            />

            {s.kind === "tool" && (
              <div className="mt-2.5 flex items-center gap-2">
                <span className="text-[12px] text-meta">Tool:</span>
                <select
                  value={s.tool ?? "search_matter"}
                  onChange={(e) => updateStep(idx, { tool: e.target.value })}
                  className="h-[34px] rounded-[6px] border border-line bg-white px-2.5 text-[13px] text-ink"
                >
                  <option value="search_matter">search_matter</option>
                  <option value="read_document">read_document</option>
                  <option value="get_matter_summary">get_matter_summary</option>
                  <option value="create_draft">create_draft</option>
                  <option value="update_review_table_cell">update_review_table_cell</option>
                  <option value="export_matter_summary">export_matter_summary</option>
                </select>
              </div>
            )}

            {s.kind === "condition" && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <Input
                  value={s.conditionField ?? "context"}
                  onChange={(e) => updateStep(idx, { conditionField: e.target.value })}
                  placeholder="Field (e.g. context)"
                  className="w-[160px]"
                />
                <select
                  value={s.conditionOperator ?? "contains"}
                  onChange={(e) => updateStep(idx, { conditionOperator: e.target.value as BuilderStep["conditionOperator"] })}
                  className="h-[34px] rounded-[6px] border border-line bg-white px-2.5 text-[13px] text-ink"
                >
                  <option value="contains">contains</option>
                  <option value="not_contains">not_contains</option>
                  <option value="equals">equals</option>
                </select>
                <Input
                  value={s.conditionValue ?? ""}
                  onChange={(e) => updateStep(idx, { conditionValue: e.target.value })}
                  placeholder="Value to match"
                  className="w-[200px]"
                />
              </div>
            )}

            {s.kind === "loop" && (
              <div className="mt-2.5 flex items-center gap-2">
                <span className="text-[12px] text-meta">Iterate over:</span>
                <Input
                  value={s.loopOver ?? "document_ids"}
                  onChange={(e) => updateStep(idx, { loopOver: e.target.value })}
                  placeholder="document_ids or parameter key"
                  className="w-[220px]"
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </form>
  );
}
