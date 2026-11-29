import { describe, expect, it, vi } from "vitest";
import {
  completeStructured,
  StructuredOutputError,
  type StructuredSchema,
} from "../src/structured";
import type { ModelProvider } from "../src/index";

const riskSchema: StructuredSchema<{ risk: "low" | "high"; summary: string }> = {
  safeParse(input: unknown) {
    if (
      typeof input === "object" &&
      input !== null &&
      ((input as { risk?: unknown }).risk === "low" || (input as { risk?: unknown }).risk === "high") &&
      typeof (input as { summary?: unknown }).summary === "string"
    ) {
      return { success: true, data: input as { risk: "low" | "high"; summary: string } };
    }
    return { success: false, error: { message: "Expected { risk: 'low'|'high', summary: string }" } };
  },
};

describe("completeStructured", () => {
  it("parses fenced JSON cleanly", async () => {
    const provider: ModelProvider = {
      name: "anthropic",
      complete: vi.fn(async () => ({
        text: '```json\n{"risk":"low","summary":"Standard indemnity"}\n```',
        tokensIn: 20,
        tokensOut: 15,
        model: "claude-sonnet-4-20250514",
      })),
    };

    const res = await completeStructured({
      task: "extraction",
      schema: riskSchema,
      messages: [{ role: "user", content: "Assess risk" }],
      providerOverrides: { anthropic: provider },
    });

    expect(res.data).toEqual({ risk: "low", summary: "Standard indemnity" });
    expect(res.repaired).toBe(false);
  });

  it("repairs invalid initial JSON in one follow-up pass", async () => {
    const complete = vi
      .fn()
      .mockResolvedValueOnce({
        text: '{"risk":"medium","summary":"Bad enum"}',
        tokensIn: 10,
        tokensOut: 10,
        model: "claude-sonnet-4-20250514",
      })
      .mockResolvedValueOnce({
        text: '{"risk":"high","summary":"Repaired"}',
        tokensIn: 15,
        tokensOut: 10,
        model: "claude-sonnet-4-20250514",
      });

    const res = await completeStructured({
      task: "extraction",
      schema: riskSchema,
      messages: [{ role: "user", content: "Assess risk" }],
      providerOverrides: { anthropic: { name: "anthropic", complete } },
    });

    expect(res.data).toEqual({ risk: "high", summary: "Repaired" });
    expect(res.repaired).toBe(true);
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it("fails closed with StructuredOutputError when repair also fails", async () => {
    const complete = vi.fn(async () => ({
      text: "not json at all",
      tokensIn: 5,
      tokensOut: 5,
      model: "claude-sonnet-4-20250514",
    }));

    await expect(
      completeStructured({
        task: "extraction",
        schema: riskSchema,
        messages: [{ role: "user", content: "Assess risk" }],
        providerOverrides: { anthropic: { name: "anthropic", complete } },
      }),
    ).rejects.toBeInstanceOf(StructuredOutputError);
  });
});
