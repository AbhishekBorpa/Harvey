import { describe, expect, it } from "vitest";
import { chunkExtractedText, isExtractionError } from "../src/handlers/ingest-document";

describe("chunkExtractedText", () => {
  it("assigns chunks to their PDF pages", () => {
    const chunks = chunkExtractedText(
      "-- Page 1 --\nFirst page text\n\n-- Page 2 --\nSecond page text",
      20,
    );

    expect(chunks.every((chunk) => chunk.page === 1 || chunk.page === 2)).toBe(true);
    expect(chunks[0]).toMatchObject({ page: 1, ord: 0, text: "First page text" });
    expect(chunks.at(-1)).toMatchObject({ page: 2, ord: chunks.length - 1 });
  });

  it("defaults unmarked text to page 1", () => {
    const chunks = chunkExtractedText("Plain document", 800);
    expect(chunks).toEqual([{ page: 1, ord: 0, text: "Plain document" }]);
  });

  it("returns no chunks for empty text", () => {
    expect(chunkExtractedText("   ")).toEqual([]);
  });

  it("splits at sentence boundaries with overlap for larger chunks", () => {
    const p1 = "Section 1.1 defines Confidential Information broadly across all affiliates and subsidiaries. ";
    const p2 = "Section 1.2 excludes publicly available information from confidentiality obligations. ";
    const p3 = "Section 1.3 requires return or destruction of materials within thirty days of termination.";
    const chunks = chunkExtractedText(p1 + p2 + p3, 210, 40);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0]?.text.endsWith("obligations.")).toBe(true);
    expect(chunks[1]?.text).toContain("Section 1.3");
  });
});

describe("isExtractionError", () => {
  it("flags extraction failures and missing OCR/transcription keys", () => {
    expect(isExtractionError("[pdf extraction failed: corrupt]")).toBe(true);
    expect(isExtractionError("[ocr required: scanned PDF]")).toBe(true);
    expect(isExtractionError("[transcription required: configure OPENAI_API_KEY]")).toBe(true);
    expect(isExtractionError("Executed Master Services Agreement")).toBe(false);
  });
});
