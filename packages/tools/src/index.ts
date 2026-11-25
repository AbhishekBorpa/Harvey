import crypto from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import {
  createDbClient,
  document,
  documentVersion,
  chunk,
  matter,
  reviewTable,
  reviewTableChange,
  type DbClient,
} from "@harvey/db";
import { can } from "@harvey/permissions";
import { audit, AuditAction } from "@harvey/audit";
import { logger } from "@harvey/shared";

export interface ToolExecutionContext {
  db?: DbClient;
  user: { id: string; workspaceId: string };
  args: Record<string, unknown>;
  traceId?: string;
  runId?: string;
}

export interface ToolResult {
  ok: boolean;
  output: string;
  data?: Record<string, unknown>;
  error?: string;
  citations?: Array<{ documentId: string; documentName?: string; page: number }>;
}

export interface ToolDefinition {
  name: string;
  description: string;
  isMutating: boolean; // Mutating tools require explicit human approval before execution
  parameters: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
  execute(ctx: ToolExecutionContext): Promise<ToolResult>;
}

function getDb(ctx: ToolExecutionContext): DbClient {
  if (ctx.db) return ctx.db;
  const databaseUrl = process.env["DATABASE_URL"];
  if (!databaseUrl) throw new Error("DATABASE_URL is not set and no DbClient was provided");
  return createDbClient(databaseUrl);
}

// 1. read_document: Read full text of an authorized document
export const readDocumentTool: ToolDefinition = {
  name: "read_document",
  description: "Reads the extracted full text and metadata of a document within an authorized matter.",
  isMutating: false,
  parameters: {
    type: "object",
    properties: {
      documentId: { type: "string", description: "The UUID of the document to read" },
    },
    required: ["documentId"],
  },
  async execute(ctx) {
    const documentId = typeof ctx.args["documentId"] === "string" ? ctx.args["documentId"] : "";
    if (!documentId) {
      return { ok: false, output: "documentId is required", error: "missing_document_id" };
    }

    const db = getDb(ctx);
    const [doc] = await db
      .select()
      .from(document)
      .where(and(
        eq(document.id, documentId),
        eq(document.workspaceId, ctx.user.workspaceId),
        isNull(document.deletedAt),
      ));

    if (!doc) {
      return { ok: false, output: "Document not found or inaccessible", error: "not_found" };
    }

    // Permission check: Fail closed if user cannot read document
    const allowed = await can({
      db,
      logger,
      user: ctx.user,
      action: "read",
      resource: { type: "document", id: doc.id, workspaceId: ctx.user.workspaceId },
    });

    if (!allowed) {
      return { ok: false, output: "Permission denied: caller cannot read this document", error: "forbidden" };
    }

    const [version] = await db
      .select()
      .from(documentVersion)
      .where(and(eq(documentVersion.documentId, doc.id), eq(documentVersion.version, doc.currentVersion)));

    const extracted = version?.extractedText ?? "";
    return {
      ok: true,
      output: extracted,
      data: {
        documentId: doc.id,
        name: doc.name,
        mime: doc.mime,
        pageCount: version?.pageCount ?? 1,
        version: doc.currentVersion,
      },
      citations: [
        {
          documentId: doc.id,
          documentName: doc.name,
          page: 1,
        },
      ],
    };
  },
};

// 2. search_matter: Search document chunks within a specific matter
export const searchMatterTool: ToolDefinition = {
  name: "search_matter",
  description: "Searches for matching text passages within an authorized matter's documents.",
  isMutating: false,
  parameters: {
    type: "object",
    properties: {
      matterId: { type: "string", description: "The UUID of the matter" },
      query: { type: "string", description: "Search query keywords or phrase" },
      limit: { type: "number", description: "Maximum chunks to return (default 10)" },
    },
    required: ["matterId", "query"],
  },
  async execute(ctx) {
    const matterId = typeof ctx.args["matterId"] === "string" ? ctx.args["matterId"] : "";
    const query = typeof ctx.args["query"] === "string" ? ctx.args["query"] : "";
    const limit = typeof ctx.args["limit"] === "number" ? Math.min(ctx.args["limit"], 50) : 10;

    if (!matterId || !query) {
      return { ok: false, output: "matterId and query are required", error: "invalid_arguments" };
    }

    const db = getDb(ctx);

    // Permission check: verify caller can read the matter
    const allowed = await can({
      db,
      logger,
      user: ctx.user,
      action: "read",
      resource: { type: "matter", id: matterId, workspaceId: ctx.user.workspaceId },
    });

    if (!allowed) {
      return { ok: false, output: "Permission denied: caller cannot access this matter", error: "forbidden" };
    }

    const docs = await db
      .select({ id: document.id, name: document.name })
      .from(document)
      .where(and(
        eq(document.workspaceId, ctx.user.workspaceId),
        eq(document.matterId, matterId),
        isNull(document.deletedAt),
      ));

    const docMap = new Map(docs.map((d) => [d.id, d.name]));
    const docIds = docs.map((d) => d.id);
    if (docIds.length === 0) {
      return { ok: true, output: "No documents found in this matter.", data: { matchesCount: 0 } };
    }

    const rows = await db
      .select()
      .from(chunk)
      .where(inArray(chunk.documentId, docIds));

    const queryTerms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = rows
      .filter((row) => {
        const text = row.text.toLowerCase();
        return queryTerms.some((term) => text.includes(term));
      })
      .slice(0, limit);

    const citations = matches.map((m) => ({
      documentId: m.documentId,
      documentName: docMap.get(m.documentId) ?? "Unknown Document",
      page: m.page,
    }));

    const outputText = matches.length > 0
      ? matches.map((m) => `[Document: ${docMap.get(m.documentId)}, Page ${m.page}]: ${m.text}`).join("\n\n")
      : "No matching excerpts found.";

    return {
      ok: true,
      output: outputText,
      data: {
        matchesCount: matches.length,
      },
      citations,
    };
  },
};

// 3. get_matter_summary: Metadata and active document list of a matter
export const getMatterSummaryTool: ToolDefinition = {
  name: "get_matter_summary",
  description: "Retrieves metadata, client info, and active document roster for a matter.",
  isMutating: false,
  parameters: {
    type: "object",
    properties: {
      matterId: { type: "string", description: "The UUID of the matter" },
    },
    required: ["matterId"],
  },
  async execute(ctx) {
    const matterId = typeof ctx.args["matterId"] === "string" ? ctx.args["matterId"] : "";
    if (!matterId) return { ok: false, output: "matterId is required", error: "missing_matter_id" };

    const db = getDb(ctx);
    const allowed = await can({
      db,
      logger,
      user: ctx.user,
      action: "read",
      resource: { type: "matter", id: matterId, workspaceId: ctx.user.workspaceId },
    });

    if (!allowed) {
      return { ok: false, output: "Permission denied for this matter", error: "forbidden" };
    }

    const [matterRow] = await db
      .select()
      .from(matter)
      .where(and(eq(matter.id, matterId), eq(matter.workspaceId, ctx.user.workspaceId)));

    if (!matterRow) {
      return { ok: false, output: "Matter not found", error: "not_found" };
    }

    const docs = await db
      .select({ id: document.id, name: document.name, mime: document.mime, size: document.size })
      .from(document)
      .where(and(
        eq(document.matterId, matterId),
        eq(document.workspaceId, ctx.user.workspaceId),
        isNull(document.deletedAt),
      ));

    return {
      ok: true,
      output: `Matter: ${matterRow.name} (${matterRow.number})\nClient: ${matterRow.client}\nDocuments (${docs.length}):\n${docs.map((d) => `- ${d.name} (${d.mime})`).join("\n")}`,
      data: {
        matterId: matterRow.id,
        name: matterRow.name,
        client: matterRow.client,
        number: matterRow.number,
        documentsCount: docs.length,
        documents: docs,
      },
    };
  },
};

// 4. create_draft: Mutating work product generator (creates draft in vault)
export const createDraftTool: ToolDefinition = {
  name: "create_draft",
  description: "Creates a new document draft in the matter vault. Mutating: requires human approval gate.",
  isMutating: true,
  parameters: {
    type: "object",
    properties: {
      matterId: { type: "string", description: "Target matter UUID" },
      title: { type: "string", description: "Title or filename of the draft (e.g. Due_Diligence_Summary.md)" },
      content: { type: "string", description: "Markdown or text content of the draft" },
      mime: { type: "string", description: "MIME type (default: text/markdown)" },
    },
    required: ["matterId", "title", "content"],
  },
  async execute(ctx) {
    const matterId = typeof ctx.args["matterId"] === "string" ? ctx.args["matterId"] : "";
    const title = typeof ctx.args["title"] === "string" ? ctx.args["title"] : "";
    const content = typeof ctx.args["content"] === "string" ? ctx.args["content"] : "";
    const mime = typeof ctx.args["mime"] === "string" ? ctx.args["mime"] : "text/markdown";

    if (!matterId || !title || !content) {
      return { ok: false, output: "matterId, title, and content are required", error: "missing_arguments" };
    }

    const db = getDb(ctx);

    // Permission check: caller must have write access to the matter
    const allowed = await can({
      db,
      logger,
      user: ctx.user,
      action: "write",
      resource: { type: "matter", id: matterId, workspaceId: ctx.user.workspaceId },
    });

    if (!allowed) {
      return { ok: false, output: "Permission denied: caller cannot create drafts in this matter", error: "forbidden" };
    }

    const hash = crypto.createHash("sha256").update(content).digest("hex");
    const [doc] = await db
      .insert(document)
      .values({
        workspaceId: ctx.user.workspaceId,
        matterId,
        name: title,
        mime,
        documentType: "draft",
        size: Buffer.byteLength(content, "utf8"),
        hash,
        currentVersion: 1,
        status: "active",
      })
      .returning();

    await db.insert(documentVersion).values({
      documentId: doc.id,
      version: 1,
      storageKey: `drafts/${doc.id}/v1.md`,
      extractedText: content,
      pageCount: 1,
      createdBy: ctx.user.id,
    });

    const traceId = ctx.traceId ?? crypto.randomUUID();
    await audit({
      db,
      logger,
      event: {
        workspaceId: ctx.user.workspaceId,
        actorId: ctx.user.id,
        action: AuditAction.DRAFT_CREATED,
        resourceType: "document",
        resourceId: doc.id,
        traceId,
        payload: { matter_id: matterId, title, version: 1, run_id: ctx.runId ?? null },
      },
    });

    return {
      ok: true,
      output: `Draft "${title}" created successfully in vault (Document ID: ${doc.id}, Version 1).`,
      data: {
        documentId: doc.id,
        version: 1,
        title,
        matterId,
      },
    };
  },
};

// 5. update_review_table_cell: Mutating cell update in structured review table
export const updateReviewTableCellTool: ToolDefinition = {
  name: "update_review_table_cell",
  description: "Updates a cell value and citations in a review table. Mutating: requires human approval gate.",
  isMutating: true,
  parameters: {
    type: "object",
    properties: {
      tableId: { type: "string", description: "Review table UUID" },
      rowId: { type: "string", description: "Row identifier" },
      columnId: { type: "string", description: "Column identifier" },
      value: { description: "Extracted value or text to place into the cell" },
      citations: {
        type: "array",
        description: "List of supporting citations [{ documentId, page }]",
      },
    },
    required: ["tableId", "rowId", "columnId", "value"],
  },
  async execute(ctx) {
    const tableId = typeof ctx.args["tableId"] === "string" ? ctx.args["tableId"] : "";
    const rowId = typeof ctx.args["rowId"] === "string" ? ctx.args["rowId"] : "";
    const columnId = typeof ctx.args["columnId"] === "string" ? ctx.args["columnId"] : "";
    const value = ctx.args["value"];
    const citations = Array.isArray(ctx.args["citations"])
      ? (ctx.args["citations"] as Array<{ documentId: string; page: number }>)
      : undefined;

    if (!tableId || !rowId || !columnId || value === undefined) {
      return { ok: false, output: "tableId, rowId, columnId, and value are required", error: "missing_arguments" };
    }

    const db = getDb(ctx);
    const [tableRow] = await db
      .select()
      .from(reviewTable)
      .where(and(eq(reviewTable.id, tableId), eq(reviewTable.workspaceId, ctx.user.workspaceId)));

    if (!tableRow) {
      return { ok: false, output: "Review table not found", error: "not_found" };
    }

    // Permission check: if table has matterId, check write access
    if (tableRow.matterId) {
      const allowed = await can({
        db,
        logger,
        user: ctx.user,
        action: "write",
        resource: { type: "matter", id: tableRow.matterId, workspaceId: ctx.user.workspaceId },
      });
      if (!allowed) {
        return { ok: false, output: "Permission denied for the review table's matter", error: "forbidden" };
      }
    }

    const existingRows = Array.isArray(tableRow.rows)
      ? [...(tableRow.rows as Array<Record<string, any>>)]
      : [];

    const rowIndex = existingRows.findIndex((r) => r["id"] === rowId);
    if (rowIndex >= 0) {
      const updatedRow = { ...existingRows[rowIndex], [columnId]: value };
      if (citations && citations.length > 0) {
        updatedRow[`_citation_${columnId}`] = citations;
      }
      existingRows[rowIndex] = updatedRow;
    } else {
      const newRow: Record<string, any> = { id: rowId, [columnId]: value };
      if (citations && citations.length > 0) {
        newRow[`_citation_${columnId}`] = citations;
      }
      existingRows.push(newRow);
    }

    await db
      .update(reviewTable)
      .set({
        rows: existingRows,
        version: tableRow.version + 1,
        updatedAt: new Date(),
      })
      .where(eq(reviewTable.id, tableId));

    await db.insert(reviewTableChange).values({
      workspaceId: ctx.user.workspaceId,
      tableId,
      actorId: ctx.user.id,
      kind: "cell_update",
      payload: { rowId, columnId, value, citations: citations ?? null },
    });

    const traceId = ctx.traceId ?? crypto.randomUUID();
    await audit({
      db,
      logger,
      event: {
        workspaceId: ctx.user.workspaceId,
        actorId: ctx.user.id,
        action: AuditAction.REVIEW_TABLE_UPDATED,
        resourceType: "review_table",
        resourceId: tableId,
        traceId,
        payload: { rowId, columnId, version: tableRow.version + 1 },
      },
    });

    return {
      ok: true,
      output: `Updated review table "${tableRow.name}" row ${rowId}, column ${columnId}.`,
      data: {
        tableId,
        rowId,
        columnId,
        value,
        version: tableRow.version + 1,
      },
    };
  },
};

// 6. export_matter_summary: Mutating summary export
export const exportMatterSummaryTool: ToolDefinition = {
  name: "export_matter_summary",
  description: "Exports a structured summary report of a matter. Mutating: requires human confirmation.",
  isMutating: true,
  parameters: {
    type: "object",
    properties: {
      matterId: { type: "string", description: "Matter UUID to export" },
      format: { type: "string", enum: ["markdown", "json"], description: "Export format" },
    },
    required: ["matterId"],
  },
  async execute(ctx) {
    const matterId = typeof ctx.args["matterId"] === "string" ? ctx.args["matterId"] : "";
    const format = ctx.args["format"] === "json" ? "json" : "markdown";
    if (!matterId) return { ok: false, output: "matterId is required", error: "missing_matter_id" };

    const db = getDb(ctx);
    const allowed = await can({
      db,
      logger,
      user: ctx.user,
      action: "read",
      resource: { type: "matter", id: matterId, workspaceId: ctx.user.workspaceId },
    });

    if (!allowed) {
      return { ok: false, output: "Permission denied for this matter", error: "forbidden" };
    }

    const [m] = await db
      .select()
      .from(matter)
      .where(and(eq(matter.id, matterId), eq(matter.workspaceId, ctx.user.workspaceId)));

    if (!m) return { ok: false, output: "Matter not found", error: "not_found" };

    const docs = await db
      .select()
      .from(document)
      .where(and(eq(document.matterId, matterId), isNull(document.deletedAt)));

    const traceId = ctx.traceId ?? crypto.randomUUID();
    await audit({
      db,
      logger,
      event: {
        workspaceId: ctx.user.workspaceId,
        actorId: ctx.user.id,
        action: AuditAction.EXPORT_INITIATED,
        resourceType: "matter",
        resourceId: matterId,
        traceId,
        payload: { format, documentsCount: docs.length },
      },
    });

    const output = format === "json"
      ? JSON.stringify({ matter: m, documentsCount: docs.length, documents: docs.map((d) => ({ id: d.id, name: d.name })) }, null, 2)
      : `# Matter Summary: ${m.name}\n\n- **Client**: ${m.client}\n- **Number**: ${m.number}\n- **Document Count**: ${docs.length}\n\n## Documents\n${docs.map((d) => `- ${d.name} (${d.mime})`).join("\n")}`;

    return {
      ok: true,
      output,
      data: { matterId: m.id, format, documentsCount: docs.length },
    };
  },
};

// Tool registry
export const tools: ToolDefinition[] = [
  readDocumentTool,
  searchMatterTool,
  getMatterSummaryTool,
  createDraftTool,
  updateReviewTableCellTool,
  exportMatterSummaryTool,
];

export function getTool(name: string): ToolDefinition | undefined {
  return tools.find((t) => t.name === name);
}

export function listTools(): ToolDefinition[] {
  return [...tools];
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  context?: Partial<ToolExecutionContext>,
): Promise<ToolResult> {
  const tool = getTool(name);
  if (!tool) {
    return { ok: false, output: `tool not found: ${name}`, error: "tool_not_found" };
  }

  const user = context?.user ?? {
    id: typeof args["userId"] === "string" ? args["userId"] : "00000000-0000-0000-0000-000000000000",
    workspaceId: typeof args["workspaceId"] === "string" ? args["workspaceId"] : "00000000-0000-0000-0000-000000000000",
  };

  const fullContext: ToolExecutionContext = {
    db: context?.db,
    user,
    args,
    traceId: context?.traceId,
    runId: context?.runId,
  };

  try {
    return await tool.execute(fullContext);
  } catch (err) {
    logger.error({ err, tool: name }, "tool.execute failed");
    return { ok: false, output: (err as Error).message, error: (err as Error).name };
  }
}
