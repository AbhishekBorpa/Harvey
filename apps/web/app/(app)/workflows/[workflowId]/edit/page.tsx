"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { WorkflowBuilder, type BuilderStep, type StepKind } from "@/components/workflows/WorkflowBuilder";

export default function EditWorkflowPage() {
  const params = useParams<{ workflowId: string }>();
  const workflowId = params?.workflowId;
  const [loading, setLoading] = React.useState(true);
  const [name, setName] = React.useState("");
  const [steps, setSteps] = React.useState<BuilderStep[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!workflowId) return;
    fetch(`/api/workflows/${workflowId}`, { credentials: "include", cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error?.message ?? "Failed to load workflow");
        const wf = d.workflow as { name?: string; definition?: { steps?: Array<Record<string, unknown>> } };
        setName(wf.name ?? "Workflow");
        const rawSteps = Array.isArray(wf.definition?.steps) ? wf.definition!.steps : [];
        setSteps(
          rawSteps.map((s, idx) => ({
            id: typeof s["id"] === "string" ? s["id"] : `step-${idx + 1}`,
            name: typeof s["name"] === "string" ? s["name"] : `Step ${idx + 1}`,
            kind: (typeof s["kind"] === "string" ? s["kind"] : s["tool"] ? "tool" : "llm") as StepKind,
            description: typeof s["description"] === "string" ? s["description"] : "",
            tool: typeof s["tool"] === "string" ? s["tool"] : undefined,
          })),
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load workflow"))
      .finally(() => setLoading(false));
  }, [workflowId]);

  if (loading) {
    return <div className="p-8 text-[13.5px] text-meta">Loading workflow...</div>;
  }
  if (error || !steps) {
    return <div className="p-8 text-[13.5px] text-red">{error ?? "Workflow not found"}</div>;
  }

  return <WorkflowBuilder workflowId={workflowId} initialName={name} initialSteps={steps} />;
}
