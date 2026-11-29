import { afterEach, describe, expect, it, vi } from "vitest";
import {
  completeWithFallback,
  NoPermittedModelError,
  resolveModelCandidates,
} from "../src/router";
import type { ModelProvider } from "../src/index";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

describe("Model router & fallback", () => {
  it("fails closed when no provider keys are configured", () => {
    delete process.env["ANTHROPIC_API_KEY"];
    delete process.env["OPENAI_API_KEY"];
    delete process.env["SARVAM_API_KEY"];

    expect(() => resolveModelCandidates({ task: "assistant_qa" })).toThrow(NoPermittedModelError);
  });

  it("routes extraction to openai first when both anthropic and openai are configured", () => {
    process.env["ANTHROPIC_API_KEY"] = "ant-key";
    process.env["OPENAI_API_KEY"] = "oai-key";

    const list = resolveModelCandidates({ task: "extraction" });
    expect(list[0]?.candidate.provider).toBe("openai");
    expect(list[0]?.candidate.model).toBe("gpt-4o-mini");
  });

  it("falls back to next permitted provider when primary fails", async () => {
    const failingAnthropic: ModelProvider = {
      name: "anthropic",
      complete: vi.fn(async () => {
        throw new Error("429 rate limited");
      }),
    };
    const workingOpenAI: ModelProvider = {
      name: "openai",
      complete: vi.fn(async (opts) => ({
        text: "Fallback answer",
        tokensIn: 10,
        tokensOut: 5,
        model: opts.model,
      })),
    };

    const res = await completeWithFallback({
      task: "legal_research",
      messages: [{ role: "user", content: "Explain Revlon duties" }],
      providerOverrides: {
        anthropic: failingAnthropic,
        openai: workingOpenAI,
      },
    });

    expect(res.text).toBe("Fallback answer");
    expect(res.provider).toBe("openai");
    expect(res.fallbackUsed).toBe(true);
    expect(res.attemptedModels).toEqual([
      "anthropic:claude-sonnet-4-20250514",
      "openai:gpt-4o",
    ]);
  });

  it("never falls back outside workspace allowedModels", async () => {
    const failingAnthropic: ModelProvider = {
      name: "anthropic",
      complete: vi.fn(async () => {
        throw new Error("503 overloaded");
      }),
    };
    const workingOpenAI: ModelProvider = {
      name: "openai",
      complete: vi.fn(async (opts) => ({
        text: "Should not be called",
        tokensIn: 1,
        tokensOut: 1,
        model: opts.model,
      })),
    };

    await expect(
      completeWithFallback({
        task: "assistant_qa",
        messages: [{ role: "user", content: "Hello" }],
        allowedModels: ["claude-sonnet-4-20250514"],
        providerOverrides: {
          anthropic: failingAnthropic,
          openai: workingOpenAI,
        },
      }),
    ).rejects.toThrow(/All permitted model candidates failed/);

    expect(workingOpenAI.complete).not.toHaveBeenCalled();
  });
});
