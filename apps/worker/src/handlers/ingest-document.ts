import crypto from "node:crypto";
import { logger } from "@harvey/shared";
import { createDbClient } from "@harvey/db";
import { document, documentVersion, chunk } from "@harvey/db";
import { and, eq } from "drizzle-orm";
import { audit, AuditAction } from "@harvey/audit";
import { dispatchEventTriggers } from "./trigger-scheduler";
import { ocrScannedPdf } from "./ocr-scanned-pdf";

export interface IngestJob {
  documentId: string;
  version: number;
}

export interface TextChunk {
  page: number;
  ord: number;
  text: string;
}

const EXTRACTION_ERROR_PREFIXES = [
  "[pdf extraction failed:",
  "[docx extraction failed:",
  "[xlsx extraction failed:",
  "[pptx extraction failed:",
  "[ocr required:",
  "[ocr failed",
  "[transcription required:",
  "[transcription failed",
  "[binary document:",
];

export function isExtractionError(extractedText: string): boolean {
  return EXTRACTION_ERROR_PREFIXES.some((prefix) => extractedText.startsWith(prefix));
}

function findBoundaryEnd(text: string, start: number, maxEnd: number): number {
  if (maxEnd >= text.length) return text.length;
  const minEnd = start + Math.floor((maxEnd - start) * 0.5);
  const window = text.slice(minEnd, maxEnd);

  const paraBreak = window.lastIndexOf("\n\n");
  if (paraBreak >= 0) return minEnd + paraBreak + 2;

  const lineBreak = window.lastIndexOf("\n");
  if (lineBreak >= 0) return minEnd + lineBreak + 1;

  const sentenceBreak = Math.max(window.lastIndexOf(". "), window.lastIndexOf("; "));
  if (sentenceBreak >= 0) return minEnd + sentenceBreak + 2;

  const wordBreak = window.lastIndexOf(" ");
  if (wordBreak > 0) return minEnd + wordBreak + 1;

  return maxEnd;
}

export function chunkExtractedText(extractedText: string, size = 800, overlap = 120): TextChunk[] {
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

  const effectiveOverlap = size >= 200 ? Math.min(overlap, Math.floor(size / 3)) : 0;
  let ord = 0;
  for (const page of pages) {
    let start = 0;
    while (start < page.text.length) {
      const targetEnd = Math.min(start + size, page.text.length);
      const end = targetEnd < page.text.length ? findBoundaryEnd(page.text, start, targetEnd) : targetEnd;
      const text = page.text.slice(start, end).trim();
      if (text) {
        chunks.push({ page: page.number, ord, text });
        ord++;
      }
      if (end >= page.text.length) break;
      const nextStart = end - effectiveOverlap;
      start = nextStart > start ? nextStart : end;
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

  let extractedText = ver.extractedText ?? "";
  let pageCount = ver.pageCount ?? 1;
  const traceId = crypto.randomUUID();

  if (extractedText.startsWith("[ocr required: scanned PDF")) {
    try {
      const ocr = await ocrScannedPdf(ver.storageKey);
      extractedText = ocr.extractedText;
      pageCount = ocr.pageCount;
      await db.update(documentVersion)
        .set({ extractedText, pageCount })
        .where(and(
          eq(documentVersion.documentId, job.documentId),
          eq(documentVersion.version, job.version),
        ));
      await audit({
        db,
        logger,
        event: {
          workspaceId: doc.workspaceId,
          actorId: ver.createdBy ?? doc.workspaceId,
          action: AuditAction.DOCUMENT_OCR_COMPLETED,
          resourceType: "document_version",
          resourceId: ver.id,
          traceId,
          payload: { version: job.version, pages: pageCount },
        },
      });
    } catch (error) {
      extractedText = `[ocr failed: ${(error as Error).message.slice(0, 300)}]`;
      await db.update(documentVersion)
        .set({ extractedText })
        .where(and(
          eq(documentVersion.documentId, job.documentId),
          eq(documentVersion.version, job.version),
        ));
      await audit({
        db,
        logger,
        event: {
          workspaceId: doc.workspaceId,
          actorId: ver.createdBy ?? doc.workspaceId,
          action: AuditAction.DOCUMENT_OCR_FAILED,
          resourceType: "document_version",
          resourceId: ver.id,
          traceId,
          payload: { version: job.version, error: (error as Error).message.slice(0, 300) },
        },
      });
      await db.update(document).set({ status: "failed", updatedAt: new Date() }).where(eq(document.id, job.documentId));
      logger.warn({ documentId: job.documentId, err: error }, "ingest: OCR failed");
      return;
    }
  }

  if (isExtractionError(extractedText)) {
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
        page_count: pageCount,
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