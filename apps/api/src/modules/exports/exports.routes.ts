import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { auditEvent, document, exportRecord, message, reviewTable, thread, user, userMemory } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit } from "@harvey/audit";
import { can, filter } from "@harvey/permissions";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export interface ExportsRoutesOptions {
  db: DbClient;
}

type ExportRow = typeof exportRecord.$inferSelect;
type ExportSession = { userId: string; workspaceId: string };
type ExportSource =
  | { kind: "document"; matterId: string }
  | { kind: "review_table"; matterId: string | null };

function exportDirectory(): string {
  return path.resolve(
    process.env["EXPORT_DIR"] ?? path.join(process.env["UPLOAD_DIR"] ?? "./uploads", "exports"),
  );
}

function requireSession(request: FastifyRequest): ExportSession {
  const session = request.session;
  if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
  return session;
}

function exportId(value: string): string {
  return z.string().uuid().parse(value);
}

function publicRecord(record: ExportRow, canApprove: boolean) {
  return {
    id: record.id,
    resourceType: record.resourceType,
    resourceId: record.resourceId,
    format: record.format,
    status: record.status,
    createdBy: record.createdBy,
    approvedBy: record.approvedBy,
    approvedAt: record.approvedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    canApprove,
  };
}

async function findSource(db: DbClient, record: ExportRow, session: ExportSession): Promise<ExportSource | null> {
  if (record.resourceType === "document") {
    const [row] = await db.select({ matterId: document.matterId }).from(document).where(and(
      eq(document.id, record.resourceId),
      eq(document.workspaceId, session.workspaceId),
      isNull(document.deletedAt),
    ));
    return row ? { kind: "document", matterId: row.matterId } : null;
  }
  if (record.resourceType === "review_table") {
    const [row] = await db.select({ matterId: reviewTable.matterId }).from(reviewTable).where(and(
      eq(reviewTable.id, record.resourceId),
      eq(reviewTable.workspaceId, session.workspaceId),
    ));
    return row ? { kind: "review_table", matterId: row.matterId } : null;
  }
  return null;
}

async function permittedSourceIds(db: DbClient, session: ExportSession) {
  const principal = { id: session.userId, workspaceId: session.workspaceId };
  const matterIds = await filter({
    db,
    logger,
    user: principal,
    resourceType: "matter",
    resourceIds: [],
    action: "read",
  });
  const documentIds = matterIds.length
    ? await filter({
        db,
        logger,
        user: principal,
        resourceType: "document",
        resourceIds: [],
        action: "read",
      })
    : [];
  const tableScope = matterIds.length
    ? or(isNull(reviewTable.matterId), inArray(reviewTable.matterId, matterIds))
    : isNull(reviewTable.matterId);
  const tableRows = await db.select({ id: reviewTable.id }).from(reviewTable).where(and(
    eq(reviewTable.workspaceId, session.workspaceId),
    tableScope,
  ));
  return { documentIds, tableIds: tableRows.map((row) => row.id) };
}

async function accessibleExportRecords(db: DbClient, session: ExportSession): Promise<ExportRow[]> {
  const resources = await permittedSourceIds(db, session);
  const records: ExportRow[] = [];
  if (resources.documentIds.length) {
    records.push(...await db.select().from(exportRecord).where(and(
      eq(exportRecord.workspaceId, session.workspaceId),
      eq(exportRecord.resourceType, "document"),
      inArray(exportRecord.resourceId, resources.documentIds),
    )));
  }
  if (resources.tableIds.length) {
    records.push(...await db.select().from(exportRecord).where(and(
      eq(exportRecord.workspaceId, session.workspaceId),
      eq(exportRecord.resourceType, "review_table"),
      inArray(exportRecord.resourceId, resources.tableIds),
    )));
  }
  return records.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

async function accessibleExportRecord(
  db: DbClient,
  id: string,
  session: ExportSession,
): Promise<ExportRow | null> {
  const resources = await permittedSourceIds(db, session);
  const permittedTypes = [];
  if (resources.documentIds.length) {
    permittedTypes.push(and(
      eq(exportRecord.resourceType, "document"),
      inArray(exportRecord.resourceId, resources.documentIds),
    ));
  }
  if (resources.tableIds.length) {
    permittedTypes.push(and(
      eq(exportRecord.resourceType, "review_table"),
      inArray(exportRecord.resourceId, resources.tableIds),
    ));
  }
  if (!permittedTypes.length) return null;
  const [record] = await db.select().from(exportRecord).where(and(
    eq(exportRecord.id, id),
    eq(exportRecord.workspaceId, session.workspaceId),
    or(...permittedTypes),
  ));
  return record ?? null;
}

async function hasApprovalAccess(
  db: DbClient,
  record: ExportRow,
  source: ExportSource,
  session: ExportSession,
): Promise<boolean> {
  if (record.createdBy === session.userId) return false;
  if (source.matterId) {
    return can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "manage",
      resource: { type: "matter", id: source.matterId, workspaceId: session.workspaceId },
    });
  }
  const [principal] = await db.select({ role: user.role }).from(user).where(and(
    eq(user.id, session.userId),
    eq(user.workspaceId, session.workspaceId),
    eq(user.status, "active"),
    isNull(user.deletedAt),
  ));
  return principal !== undefined && ["owner", "admin"].includes(principal.role);
}

function csvCell(value: unknown): string {
  const raw = value == null
    ? ""
    : typeof value === "string"
      ? value
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  const text = /^[\t\r\n ]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${text.replaceAll('"', '""')}"`;
}

function toCsv(snapshot: Record<string, unknown>, resourceType: string): string {
  if (resourceType === "document") {
    const text = typeof snapshot["extractedText"] === "string" ? snapshot["extractedText"] : "";
    const marker = /(?:^|\n)-- Page (\d+) --\s*\n/g;
    const matches = [...text.matchAll(marker)];
    const pages = matches.length
      ? matches.map((match, index) => {
          const start = (match.index ?? 0) + match[0].length;
          const end = matches[index + 1]?.index ?? text.length;
          return { page: match[1] ?? String(index + 1), text: text.slice(start, end).trim() };
        })
      : [{ page: "1", text }];
    const version = String(snapshot["version"] ?? "");
    return [
      ["Name", "Version", "Page", "Text"].map(csvCell).join(","),
      ...pages.map((page) =>
        [snapshot["name"], version, page.page, page.text].map(csvCell).join(","),
      ),
    ].join("\r\n");
  }

  const columns = Array.isArray(snapshot["columns"]) ? snapshot["columns"] : [];
  const rows = Array.isArray(snapshot["rows"])
    ? snapshot["rows"]
    : [];
  const names = columns.map((column, index) => {
    if (typeof column !== "object" || column === null || Array.isArray(column)) return `Column ${index + 1}`;
    const name = (column as Record<string, unknown>)["name"];
    return typeof name === "string" ? name : `Column ${index + 1}`;
  });
  const headers = ["File", ...names, ...names.map((name) => `${name} citation`)];
  return [
    headers.map(csvCell).join(","),
    ...rows.map((row) => {
      const values = typeof row === "object" && row !== null && !Array.isArray(row)
        ? row as Record<string, unknown>
        : {};
      const cells = names.map((name) => values[name]);
      const cellValues = cells.map((cell) =>
        typeof cell === "object" && cell !== null && !Array.isArray(cell) && "value" in cell
          ? (cell as Record<string, unknown>)["value"]
          : cell,
      );
      const citations = cells.map((cell) => {
        if (typeof cell !== "object" || cell === null || Array.isArray(cell)) return "";
        const cellRecord = cell as Record<string, unknown>;
        if (!Array.isArray(cellRecord["citations"])) return "";
        return cellRecord["citations"].map((item) => {
          if (typeof item !== "object" || item === null || Array.isArray(item)) return "";
          const citation = item as Record<string, unknown>;
          return `${citation["documentId"]} v${citation["version"]} p${citation["page"]} - ${citation["quote"]}`;
        }).filter(Boolean).join("; ");
      });
      return [values["documentName"] ?? values["documentId"], ...cellValues, ...citations].map(csvCell).join(",");
    }),
  ].join("\r\n");
}

function createFile(record: ExportRow): string {
  if (!record.snapshot || typeof record.snapshot !== "object" || Array.isArray(record.snapshot)) {
    throw new Error("Export snapshot is missing or invalid");
  }
  const snapshot = record.snapshot as Record<string, unknown>;
  if (record.format === "json") {
    return JSON.stringify(snapshot, null, 2);
  }
  if (record.format === "csv") {
    return toCsv(snapshot, record.resourceType);
  }
  if (record.format === "txt" && record.resourceType === "document") {
    return typeof snapshot["extractedText"] === "string" ? snapshot["extractedText"] : "";
  }
  throw new Error(`Unsupported export format: ${record.format}`);
}

export const exportsRoutes: FastifyPluginAsync<ExportsRoutesOptions> = async (fastify, { db }) => {
  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const records = await accessibleExportRecords(db, session);
    const exports = [];
    for (const record of records) {
      const source = await findSource(db, record, session);
      if (!source) continue;
      const canApprove = await hasApprovalAccess(db, record, source, session);
      exports.push(publicRecord(record, canApprove));
    }
    return reply.send({ exports, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = exportId(request.params.id);
    const record = await accessibleExportRecord(db, id, session);
    if (!record) throw new AppError(ErrorCode.NOT_FOUND, "Export not found", 404, traceId);
    const source = await findSource(db, record, session);
    if (!source) throw new AppError(ErrorCode.NOT_FOUND, "Export not found", 404, traceId);
    const canApprove = await hasApprovalAccess(db, record, source, session);
    return reply.send({ export: publicRecord(record, canApprove), trace_id: traceId });
  });

  fastify.post<{ Params: { id: string } }>("/:id/approve", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = exportId(request.params.id);
    const record = await accessibleExportRecord(db, id, session);
    if (!record) throw new AppError(ErrorCode.NOT_FOUND, "Export not found", 404, traceId);
    const source = await findSource(db, record, session);
    if (!source) throw new AppError(ErrorCode.NOT_FOUND, "Export not found", 404, traceId);
    if (!(await hasApprovalAccess(db, record, source, session))) {
      throw new AppError(ErrorCode.FORBIDDEN, "You cannot approve this export", 403, traceId);
    }
    if (record.status !== "awaiting_approval") {
      throw new AppError(ErrorCode.CONFLICT, "Export is not awaiting approval", 409, traceId);
    }

    const approvedAt = new Date();
    const [claimed] = await db.update(exportRecord).set({
      status: "approved",
      approvedBy: session.userId,
      approvedAt,
      updatedAt: approvedAt,
    }).where(and(
      eq(exportRecord.id, record.id),
      eq(exportRecord.status, "awaiting_approval"),
    )).returning();
    if (!claimed) throw new AppError(ErrorCode.CONFLICT, "Export is no longer awaiting approval", 409, traceId);

    let storageKey: string | undefined;
    let temporaryPath: string | undefined;
    try {
      const body = createFile(record);
      const directory = exportDirectory();
      await fs.mkdir(directory, { recursive: true, mode: 0o700 });
      await fs.chmod(directory, 0o700);
      storageKey = path.join(directory, `${record.id}.${record.format}`);
      temporaryPath = `${storageKey}.${crypto.randomUUID()}.tmp`;
      await fs.writeFile(temporaryPath, body, { encoding: "utf8", flag: "wx", mode: 0o600 });
      await fs.rename(temporaryPath, storageKey);
      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "export.approved",
          resourceType: "export",
          resourceId: record.id,
          traceId,
          payload: { resource_type: record.resourceType, resource_id: record.resourceId, format: record.format },
        },
      });
      await db.update(exportRecord).set({
        status: "ready",
        storageKey,
        updatedAt: new Date(),
      }).where(eq(exportRecord.id, record.id));
    } catch (error) {
      for (const file of [temporaryPath, storageKey].filter((file): file is string => Boolean(file))) {
        try {
          await fs.rm(file, { force: true });
        } catch (cleanupError) {
          logger.error({ err: cleanupError, exportId: record.id, file }, "export temporary file cleanup failed");
        }
      }
      await db.update(exportRecord).set({
        status: "failed",
        updatedAt: new Date(),
      }).where(eq(exportRecord.id, record.id));
      logger.error({ err: error, exportId: record.id, traceId }, "export generation failed");
      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "export.failed",
          resourceType: "export",
          resourceId: record.id,
          traceId,
        },
      });
      throw new AppError(ErrorCode.INTERNAL_ERROR, "Export generation failed", 500, traceId);
    }

    const [updated] = await db.select().from(exportRecord).where(eq(exportRecord.id, record.id));
    return reply.send({ export: publicRecord(updated, false), trace_id: traceId });
  });

  fastify.post<{ Params: { id: string } }>("/:id/reject", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = exportId(request.params.id);
    const record = await accessibleExportRecord(db, id, session);
    if (!record) throw new AppError(ErrorCode.NOT_FOUND, "Export not found", 404, traceId);
    const source = await findSource(db, record, session);
    if (!source) throw new AppError(ErrorCode.NOT_FOUND, "Export not found", 404, traceId);
    if (!(await hasApprovalAccess(db, record, source, session))) {
      throw new AppError(ErrorCode.FORBIDDEN, "You cannot reject this export", 403, traceId);
    }
    const [rejected] = await db.update(exportRecord).set({
      status: "rejected",
      updatedAt: new Date(),
    }).where(and(
      eq(exportRecord.id, record.id),
      eq(exportRecord.status, "awaiting_approval"),
    )).returning();
    if (!rejected) throw new AppError(ErrorCode.CONFLICT, "Export is no longer awaiting approval", 409, traceId);
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "export.rejected",
        resourceType: "export",
        resourceId: record.id,
        traceId,
      },
    });
    return reply.send({ export: publicRecord(rejected, false), trace_id: traceId });
  });

  fastify.get<{ Params: { id: string } }>("/:id/download", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = exportId(request.params.id);
    const record = await accessibleExportRecord(db, id, session);
    if (!record) throw new AppError(ErrorCode.NOT_FOUND, "Export not found", 404, traceId);
    const source = await findSource(db, record, session);
    if (!source) throw new AppError(ErrorCode.NOT_FOUND, "Export not found", 404, traceId);
    if (record.status !== "ready" || !record.storageKey) {
      throw new AppError(ErrorCode.CONFLICT, "Export is not ready to download", 409, traceId);
    }
    const storageKey = path.resolve(record.storageKey);
    const relativePath = path.relative(exportDirectory(), storageKey);
    if (!relativePath || relativePath === "." || relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
      throw new AppError(ErrorCode.INTERNAL_ERROR, "Export file is unavailable", 500, traceId);
    }
    let body: Buffer;
    try {
      body = await fs.readFile(storageKey);
    } catch (error) {
      logger.error({ err: error, exportId: record.id, traceId }, "approved export file missing");
      throw new AppError(ErrorCode.NOT_FOUND, "Export file not found", 404, traceId);
    }
    const contentType = record.format === "json"
      ? "application/json; charset=utf-8"
      : record.format === "txt"
        ? "text/plain; charset=utf-8"
        : "text/csv; charset=utf-8";
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "export.downloaded",
        resourceType: "export",
        resourceId: record.id,
        traceId,
      },
    });
    return reply
      .header("Content-Type", contentType)
      .header("Content-Disposition", `attachment; filename="export-${record.id}.${record.format}"`)
      .header("Cache-Control", "no-store")
      .send(body);
  });

  // POST /exports/subject-access — GDPR/CCPA portable JSON export for a workspace user
  fastify.post("/subject-access", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, traceId);
    if (session.role !== "owner" && session.role !== "admin") {
      throw new AppError(ErrorCode.FORBIDDEN, "Admin or owner role required", 403, traceId);
    }

    const { user_id } = z.object({ user_id: z.string().uuid() }).parse(request.body);
    const [targetUser] = await db
      .select()
      .from(user)
      .where(and(eq(user.id, user_id), eq(user.workspaceId, session.workspaceId)));
    if (!targetUser) {
      throw new AppError(ErrorCode.NOT_FOUND, "User not found", 404, traceId);
    }

    const [threads, memories, audits] = await Promise.all([
      db.select().from(thread).where(and(eq(thread.workspaceId, session.workspaceId), eq(thread.userId, user_id))),
      db.select().from(userMemory).where(and(eq(userMemory.workspaceId, session.workspaceId), eq(userMemory.userId, user_id))),
      db.select().from(auditEvent).where(and(eq(auditEvent.workspaceId, session.workspaceId), eq(auditEvent.actorId, user_id))),
    ]);

    const threadIds = threads.map((t) => t.id);
    const messages = threadIds.length
      ? await db.select().from(message).where(inArray(message.threadId, threadIds))
      : [];

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "export.subject_access",
        resourceType: "user",
        resourceId: user_id,
        traceId,
        payload: { threads: threads.length, messages: messages.length, memories: memories.length, audits: audits.length },
      },
    });

    return reply
      .header("Cache-Control", "no-store")
      .send({
        exported_at: new Date().toISOString(),
        workspace_id: session.workspaceId,
        user: {
          id: targetUser.id,
          email: targetUser.email,
          name: targetUser.name,
          role: targetUser.role,
          status: targetUser.status,
        },
        threads,
        messages,
        memories,
        audit_events: audits,
        trace_id: traceId,
      });
  });
};
