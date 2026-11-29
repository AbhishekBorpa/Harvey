import { describe, expect, it } from "vitest";
import { computeCompletionCostUsd } from "../src/pricing";

describe("computeCompletionCostUsd", () => {
  it("computes USD cost accurately for known models", () => {
    const cost = computeCompletionCostUsd({
      model: "claude-sonnet-4-20250514",
      tokensIn: 100_000,
      tokensOut: 10_000,
    });
    // 0.1 * 3.0 + 0.01 * 15.0 = 0.30 + 0.15 = 0.45
    expect(cost).toBe(0.45);
  });

  it("computes USD cost for gpt-4o-mini", () => {
    const cost = computeCompletionCostUsd({
      model: "gpt-4o-mini",
      tokensIn: 1_000_000,
      tokensOut: 1_000_000,
    });
    expect(cost).toBe(0.75);
  });

  it("clamps negative token counts to zero", () => {
    expect(computeCompletionCostUsd({ model: "gpt-4o", tokensIn: -50, tokensOut: 0 })).toBe(0);
  });
});
