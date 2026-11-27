import { afterEach, describe, expect, it, vi } from "vitest";
import { summarizeEmailWithAi } from "../src/modules/outlook/outlook.routes";

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env["OPENAI_API_KEY"];
});

describe("summarizeEmailWithAi", () => {
  it("uses heuristic fallback when no LLM provider key is configured", async () => {
    const res = await summarizeEmailWithAi({
      subject: "Indemnity Cap Redline",
      sender: "counsel@acme.com",
      body: "Please confirm the 12-month liability cap by Friday. Indemnification remains uncapped for IP.",
      matterContext: {
        name: "Acme MSA",
        client: "Acme Corp",
        documentCount: 3,
        topDocuments: ["MSA_v2.docx"],
      },
    });

    expect(res.mode).toBe("heuristic");
    expect(res.summary).toContain("Acme MSA");
    expect(res.actionItems.length).toBeGreaterThan(0);
    expect(res.risksAndDeadlines.length).toBeGreaterThan(0);
  });

  it("uses LLM structured output when an API key is configured", async () => {
    process.env["OPENAI_API_KEY"] = "test-openai-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                summary: "Counterparty requests a 12-month fee cap.",
                actionItems: ["Confirm fee cap with partner"],
                risksAndDeadlines: ["Friday closing deadline"],
                suggestedReply: "Hi counsel, we will review and revert.",
              }),
            },
          },
        ],
        model: "gpt-4o",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));

    const res = await summarizeEmailWithAi({
      subject: "Indemnity Cap Redline",
      sender: "counsel@acme.com",
      body: "Please confirm the 12-month liability cap by Friday.",
      matterContext: null,
    });

    expect(res.mode).toBe("llm");
    expect(res.summary).toBe("Counterparty requests a 12-month fee cap.");
    expect(res.actionItems).toEqual(["Confirm fee cap with partner"]);
  });
});
