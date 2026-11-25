import { describe, expect, it } from "vitest";
import { chunkExtractedText } from "../src/handlers/ingest-document";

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
});
