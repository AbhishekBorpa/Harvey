import { describe, expect, it } from "vitest";
import { renderPromptTemplate } from "../src/prompts";

describe("renderPromptTemplate", () => {
  it("interpolates variables and preserves unknown placeholders", () => {
    const out = renderPromptTemplate(
      "Review {{document_type}} under {{ jurisdiction }} law. {{unknown}}",
      { document_type: "SPA", jurisdiction: "Delaware" },
    );
    expect(out).toBe("Review SPA under Delaware law. {{unknown}}");
  });
});
