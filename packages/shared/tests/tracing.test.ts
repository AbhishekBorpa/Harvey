import { describe, expect, it } from "vitest";
import { startAiSpan } from "../src/tracing";

describe("startAiSpan", () => {
  it("records traceId, duration, and gen_ai attributes", () => {
    const span = startAiSpan({
      name: "gen_ai.completion",
      traceId: "trace-123",
      attributes: { "gen_ai.system": "anthropic" },
    });

    const record = span.end({
      "gen_ai.request.model": "claude-sonnet-4-20250514",
      "gen_ai.usage.input_tokens": 120,
      "gen_ai.usage.output_tokens": 45,
      "gen_ai.cost_usd": 0.001035,
    });

    expect(record.traceId).toBe("trace-123");
    expect(record.status).toBe("ok");
    expect(record.attributes["gen_ai.system"]).toBe("anthropic");
    expect(record.attributes["gen_ai.usage.input_tokens"]).toBe(120);
  });

  it("records error status on fail()", () => {
    const span = startAiSpan({ name: "gen_ai.completion" });
    const record = span.fail(new Error("timeout"));
    expect(record.status).toBe("error");
    expect(record.error).toBe("timeout");
  });
});
