import crypto from "node:crypto";
import { logger } from "@harvey/shared";
import { createDbClient } from "@harvey/db";
import { document, documentVersion, chunk } from "@harvey/db";
import { and, eq } from "drizzle-orm";
import { audit, AuditAction } from "@harvey/audit";
import { dispatchEventTriggers } from "./trigger-scheduler";

export interface IngestJob {
  documentId: string;
  version: number;
}

export interface TextChunk {
  page: number;
  ord: number;
  text: string;
}

export function chunkExtractedText(extractedText: string, size = 800): TextChunk[] {
  const chunks: TextChunk[] = [];
  const pagePattern = /(?:^|\n)-- Page (\d+) --\n/g;
  const pages: Array<{ number: number; text: string }> = [];
  let match: RegExpExecArray | null;
  let previousEnd = 0;
  let previousPage = 1;

  while ((match = pagePattern.exec(extractedText)) !== null) {
    if (match.index > previousEnd) {
      pages.push({
        number: previousPage,
        text: extractedText.slice(previousEnd, match.index),
      });
    }
    previousPage = Number(match[1]);
    previousEnd = match.index + match[0].length;
  }
  pages.push({ number: previousPage, text: extractedText.slice(previousEnd) });

  let ord = 0;
  for (const page of pages) {
    for (let i = 0; i < page.text.length; i += size) {
      const text = page.text.slice(i, i + size).trim();
      if (text) {
        chunks.push({ page: page.number, ord, text });
        ord++;
      }
    }
  }

  return chunks;
}

export async function ingestDocument(job: IngestJob) {
  const db = createDbClient(process.env["DATABASE_URL"]!);
  const [doc] = await db.select().from(document).where(eq(document.id, job.documentId));
  if (!doc) {
    logger.warn({ documentId: job.documentId }, "ingest: document not found");
    return;
  }
  const [ver] = await db.select().from(documentVersion).where(and(
    eq(documentVersion.documentId, job.documentId),
    eq(documentVersion.version, job.version),
  ));
  if (!ver) return;
  await db.delete(chunk).where(and(
    eq(chunk.documentId, job.documentId),
    eq(chunk.version, job.version),
  ));

  const extractedText = ver.extractedText ?? "";
  if (extractedText.startsWith("[pdf extraction failed:")) {
    await db.update(document).set({ status: "failed", updatedAt: new Date() }).where(eq(document.id, job.documentId));
    logger.warn({ documentId: job.documentId }, "ingest: extraction failed");
    return;
  }

  const chunks = chunkExtractedText(extractedText);
  if (chunks.length > 0) {
    await db.insert(chunk).values(chunks.map((item) => ({
      documentId: doc.id,
      version: job.version,
      page: item.page,
      ord: item.ord,
      text: item.text,
    })));
  }
  logger.info({ documentId: job.documentId, chunks: chunks.length }, "ingest: done");
  await db.update(document).set({ status: "ready", updatedAt: new Date() }).where(eq(document.id, job.documentId));

  const traceId = crypto.randomUUID();
  await audit({
    db,
    logger,
    event: {
      workspaceId: doc.workspaceId,
      actorId: ver.createdBy ?? doc.workspaceId,
      action: AuditAction.DOCUMENT_INGESTED,
      resourceType: "document",
      resourceId: doc.id,
      traceId,
      payload: {
        version: job.version,
        chunks_count: chunks.length,
        page_count: ver.pageCount ?? 1,
      },
    },
  });

  try {
    await dispatchEventTriggers(db, {
      name: "document.ingested",
      workspaceId: doc.workspaceId,
      payload: {
        documentId: doc.id,
        matterId: doc.matterId,
        name: doc.name,
        version: job.version,
        chunksCount: chunks.length,
      },
    });
  } catch (err) {
    logger.error({ err, documentId: doc.id }, "ingest: failed to dispatch event triggers");
  }
}