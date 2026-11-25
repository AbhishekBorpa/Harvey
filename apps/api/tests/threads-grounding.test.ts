import { describe, expect, it } from "vitest";
import { enforceCitationGrounding, NO_SOURCE_ANSWER, type GroundedCitation } from "../src/modules/threads/threads.routes";

const sampleCitations: GroundedCitation[] = [
  { index: 1, document_id: "doc-1", document_name: "MSA.pdf", page: 4, version: 1, snippet: "30 days notice" },
  { index: 2, document_id: "doc-2", document_name: "NDA.pdf", page: 2, version: 1, snippet: "English law" },
];

describe("threads citation grounding guard", () => {
  it("fails closed to NO_SOURCE_ANSWER when no valid citations exist", () => {
    expect(enforceCitationGrounding("The contract has a 30-day notice period.", [])).toEqual({
      answer: NO_SOURCE_ANSWER,
      citedCitations: [],
    });

    // Citations missing a valid 1-based page number are also rejected
    expect(
      enforceCitationGrounding("The contract has a 30-day notice period [1].", [
        { ...sampleCitations[0]!, page: 0 },
      ]),
    ).toEqual({
      answer: NO_SOURCE_ANSWER,
      citedCitations: [],
    });
  });

  it("strips phantom citation indexes not present in retrieved sources", () => {
    const res = enforceCitationGrounding(
      "Termination requires 30 days notice [1] and arbitration [99].",
      sampleCitations,
    );
    expect(res.answer).toBe("Termination requires 30 days notice [1] and arbitration .");
    expect(res.citedCitations).toHaveLength(1);
    expect(res.citedCitations[0]?.index).toBe(1);
  });

  it("attaches grounded citation markers when model omits inline brackets on a substantive answer", () => {
    const res = enforceCitationGrounding(
      "Either party may terminate the Master Services Agreement upon thirty days written notice.",
      sampleCitations,
    );
    expect(res.answer).toContain("[1][2]");
    expect(res.citedCitations).toHaveLength(2);
  });
});
