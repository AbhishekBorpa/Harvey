import { describe, expect, it } from "vitest";
import { groundExtractionCells, splitDocumentPages } from "../src/handlers/extract-review-table";

const columns = [
  { name: "Parties", type: "Text" },
  { name: "Execution date", type: "Date" },
];

describe("review-table extraction grounding", () => {
  it("splits extracted text into page-anchored evidence", () => {
    expect(splitDocumentPages("-- Page 1 --\nAcme and Northwind\n\n-- Page 2 --\nSigned 12 March 2025"))
      .toEqual([
        { page: 1, text: "Acme and Northwind" },
        { page: 2, text: "Signed 12 March 2025" },
      ]);
  });

  it("keeps a value only when its quoted evidence exists on the cited page", () => {
    const pages = splitDocumentPages("-- Page 1 --\nAcme and Northwind are the parties.\n-- Page 2 --\nSigned on 12 March 2025.");
    const cells = groundExtractionCells(JSON.stringify({
      cells: [
        { column: "Parties", value: "Acme and Northwind", page: 1, quote: "Acme and Northwind are the parties." },
        { column: "Execution date", value: "12 March 2025", page: 1, quote: "Signed on 12 March 2025." },
      ],
    }), columns, "doc-1", 3, pages);

    expect(cells["Parties"]).toMatchObject({
      value: "Acme and Northwind",
      status: "supported",
      citations: [{ documentId: "doc-1", version: 3, page: 1 }],
    });
    expect(cells["Execution date"]).toEqual({ value: null, status: "not_found", citations: [] });
  });

  it("rejects malformed or duplicate model output rather than persisting ambiguous cells", () => {
    const pages = [{ page: 1, text: "The agreement starts on 1 January 2025." }];
    expect(() => groundExtractionCells("not JSON", columns, "doc-1", 1, pages)).toThrow();
    expect(() => groundExtractionCells(JSON.stringify({
      cells: [
        { column: "Parties", value: "Acme", page: 1, quote: "Acme" },
        { column: "Parties", value: "Northwind", page: 1, quote: "Northwind" },
      ],
    }), columns, "doc-1", 1, pages)).toThrow(/duplicate column/);
  });
});
