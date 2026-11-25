import { describe, expect, it, vi } from "vitest";
import {
  getTool,
  listTools,
  executeTool,
  readDocumentTool,
  createDraftTool,
  updateReviewTableCellTool,
  exportMatterSummaryTool,
} from "../src/index";

describe("legal tools registry", () => {
  it("registers all foundational legal tools with correct mutating classification", () => {
    const all = listTools();
    expect(all.length).toBeGreaterThanOrEqual(6);

    const mutatingTools = all.filter((t) => t.isMutating).map((t) => t.name);
    const readOnlyTools = all.filter((t) => !t.isMutating).map((t) => t.name);

    expect(readOnlyTools).toContain("read_document");
    expect(readOnlyTools).toContain("search_matter");
    expect(readOnlyTools).toContain("get_matter_summary");

    expect(mutatingTools).toContain("create_draft");
    expect(mutatingTools).toContain("update_review_table_cell");
    expect(mutatingTools).toContain("export_matter_summary");
  });

  it("retrieves individual tools by name", () => {
    expect(getTool("read_document")).toBeDefined();
    expect(getTool("create_draft")).toBeDefined();
    expect(getTool("non_existent")).toBeUndefined();
  });

  it("handles missing arguments gracefully", async () => {
    const res = await executeTool("read_document", {});
    expect(res.ok).toBe(false);
    expect(res.error).toBe("missing_document_id");
  });

  it("fails closed on missing required arguments for draft creation", async () => {
    const res = await createDraftTool.execute({
      user: { id: "user-1", workspaceId: "ws-1" },
      args: { matterId: "m-1" }, // missing title and content
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe("missing_arguments");
  });

  it("fails closed on missing required arguments for review table update", async () => {
    const res = await updateReviewTableCellTool.execute({
      user: { id: "user-1", workspaceId: "ws-1" },
      args: { tableId: "tbl-1" }, // missing rowId, columnId, value
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe("missing_arguments");
  });

  it("returns error for unknown tool execution", async () => {
    const res = await executeTool("arbitrary_unknown", {});
    expect(res.ok).toBe(false);
    expect(res.error).toBe("tool_not_found");
  });
});
