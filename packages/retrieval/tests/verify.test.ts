import { describe, expect, it } from "vitest";
import { verifyAnswerClaims } from "../src/verify";

describe("verifyAnswerClaims", () => {
  const sources = [
    {
      index: 1,
      documentId: "doc-1",
      documentName: "MSA.pdf",
      page: 12,
      text: 'The aggregate liability cap shall not exceed $5,000,000 and either party may terminate upon 30 days written notice. "Time is of the essence" applies to all closing deliverables.',
    },
  ];

  it("marks grounded claims with matching quotes and numbers as verified", () => {
    const report = verifyAnswerClaims({
      answer:
        'The aggregate liability cap is $5,000,000 with 30 days written notice [1]. The contract states "Time is of the essence" for closing deliverables [1].',
      sources,
    });

    expect(report.summary.totalClaims).toBe(2);
    expect(report.summary.verifiedCount).toBe(2);
    expect(report.summary.issueFoundCount).toBe(0);
  });

  it("flags fabricated dollar amounts and misquoted text as issue_found", () => {
    const report = verifyAnswerClaims({
      answer:
        'The aggregate liability cap is $9,500,000 [1]. The contract states "Unlimited consequential damages apply" [1].',
      sources,
    });

    expect(report.summary.issueFoundCount).toBe(2);
    expect(report.claims[0]?.status).toBe("issue_found");
    expect(report.claims[1]?.status).toBe("issue_found");
  });

  it("flags uncited claims with low overlap as needs_review", () => {
    const report = verifyAnswerClaims({
      answer: "Arbitration shall take place in Singapore under ICC rules.",
      sources,
    });

    expect(report.claims[0]?.status).toBe("needs_review");
    expect(report.summary.needsReviewCount).toBe(1);
  });
});
