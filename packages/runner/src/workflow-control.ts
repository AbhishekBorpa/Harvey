export const MAX_LOOP_ITERATIONS = 25;

export interface ConditionPredicate {
  field: string; // "context" | "parameters.<key>"
  operator: "contains" | "not_contains" | "equals";
  value: string;
}

export interface WorkflowStepDef {
  id?: string;
  name?: string;
  description?: string;
  kind?: "llm" | "tool" | "condition" | "parallel" | "loop";
  tool?: string;
  args?: Record<string, unknown>;
  if?: ConditionPredicate;
  then?: WorkflowStepDef[];
  else?: WorkflowStepDef[];
  branches?: WorkflowStepDef[][];
  over?: string;
  maxIterations?: number;
  step?: WorkflowStepDef;
  [key: string]: unknown;
}

export function evaluateCondition(
  predicate: ConditionPredicate,
  state: { context: string; parameters?: Record<string, unknown> },
): boolean {
  let actual = "";
  if (predicate.field === "context") {
    actual = state.context;
  } else if (predicate.field.startsWith("parameters.")) {
    const key = predicate.field.slice("parameters.".length);
    const val = state.parameters?.[key];
    actual = val == null ? "" : String(val);
  }

  const target = predicate.value ?? "";
  if (predicate.operator === "equals") return actual.trim() === target.trim();
  if (predicate.operator === "not_contains") {
    return !actual.toLowerCase().includes(target.toLowerCase());
  }
  return actual.toLowerCase().includes(target.toLowerCase());
}

export async function runControlFlowStep(params: {
  step: WorkflowStepDef;
  context: string;
  parameters?: Record<string, unknown>;
  documentIds?: string[];
  runLeaf: (
    leaf: WorkflowStepDef,
    ctx: string,
    extraParams?: Record<string, unknown>,
  ) => Promise<string>;
}): Promise<{ context: string; branchTaken?: string; iterations?: number }> {
  const { step, context, parameters, documentIds, runLeaf } = params;

  if (step.kind === "condition" && step.if) {
    const matched = evaluateCondition(step.if, { context, parameters });
    const branch = matched ? (step.then ?? []) : (step.else ?? []);
    let nextCtx = context;
    for (const sub of branch) {
      nextCtx = await runLeaf(sub, nextCtx, parameters);
    }
    return { context: nextCtx, branchTaken: matched ? "then" : "else" };
  }

  if (step.kind === "parallel" && Array.isArray(step.branches)) {
    const outputs = await Promise.all(
      step.branches.map(async (branch) => {
        let branchCtx = context;
        for (const sub of branch) {
          branchCtx = await runLeaf(sub, branchCtx, parameters);
        }
        return branchCtx;
      }),
    );
    return { context: outputs.filter(Boolean).join("\n\n") };
  }

  if (step.kind === "loop" && step.step) {
    const rawItems =
      step.over === "document_ids"
        ? (documentIds ?? [])
        : Array.isArray(parameters?.[step.over ?? ""])
          ? (parameters![step.over!] as unknown[])
          : [];
    const cap = Math.min(step.maxIterations ?? MAX_LOOP_ITERATIONS, MAX_LOOP_ITERATIONS);
    const items = rawItems.slice(0, Math.max(0, cap));
    const outputs: string[] = [];

    for (let idx = 0; idx < items.length; idx++) {
      const mergedParams = { ...(parameters ?? {}), loop_item: items[idx], loop_index: idx };
      const out = await runLeaf(step.step, context, mergedParams);
      outputs.push(out);
    }
    return { context: outputs.filter(Boolean).join("\n\n"), iterations: items.length };
  }

  const out = await runLeaf(step, context, parameters);
  return { context: out };
}
