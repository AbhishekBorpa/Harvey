import { describe, expect, it, vi } from "vitest";
import {
  evaluateCondition,
  MAX_LOOP_ITERATIONS,
  runControlFlowStep,
} from "../src/workflow-control";

describe("Workflow control flow", () => {
  it("evaluates declarative conditions against context and parameters", () => {
    expect(
      evaluateCondition(
        { field: "context", operator: "contains", value: "Delaware" },
        { context: "Governed by Delaware law." },
      ),
    ).toBe(true);

    expect(
      evaluateCondition(
        { field: "parameters.tier", operator: "equals", value: "enterprise" },
        { context: "", parameters: { tier: "enterprise" } },
      ),
    ).toBe(true);
  });

  it("executes then/else branches on condition steps", async () => {
    const runLeaf = vi.fn(async (leaf) => `ran:${leaf.name}`);
    const res = await runControlFlowStep({
      step: {
        kind: "condition",
        if: { field: "context", operator: "contains", value: "risk" },
        then: [{ name: "escalate" }],
        else: [{ name: "approve" }],
      },
      context: "High risk indemnity found",
      runLeaf,
    });

    expect(res.branchTaken).toBe("then");
    expect(res.context).toBe("ran:escalate");
  });

  it("executes parallel branches concurrently and merges outputs", async () => {
    const runLeaf = vi.fn(async (leaf) => `out:${leaf.name}`);
    const res = await runControlFlowStep({
      step: {
        kind: "parallel",
        branches: [[{ name: "tax" }], [{ name: "ip" }]],
      },
      context: "deal",
      runLeaf,
    });

    expect(res.context).toBe("out:tax\n\nout:ip");
  });

  it("caps loop iterations at MAX_LOOP_ITERATIONS", async () => {
    const runLeaf = vi.fn(async (_leaf, _ctx, p) => String(p?.["loop_index"]));
    const items = Array.from({ length: 40 }, (_, i) => `doc-${i}`);
    const res = await runControlFlowStep({
      step: {
        kind: "loop",
        over: "document_ids",
        step: { name: "extract" },
      },
      context: "",
      documentIds: items,
      runLeaf,
    });

    expect(res.iterations).toBe(MAX_LOOP_ITERATIONS);
    expect(runLeaf).toHaveBeenCalledTimes(MAX_LOOP_ITERATIONS);
  });
});
