import { logger } from "@harvey/shared";
import { createDbClient } from "@harvey/db";
import { chunk } from "@harvey/db";
import { eq } from "drizzle-orm";
import { embedText } from "@harvey/models";

export interface EmbedJob {
  documentId: string;
  version: number;
}

export async function embedChunks(job: EmbedJob) {
  const db = createDbClient(process.env["DATABASE_URL"]!);
  const rows = await db.select().from(chunk).where(eq(chunk.documentId, job.documentId));
  for (const c of rows) {
    if (c.embeddingRef) continue;
    try {
      const embedding = await embedText(c.text);
      await db.update(chunk).set({
        embeddingRef: JSON.stringify(embedding),
        embedding,
      }).where(eq(chunk.id, c.id));
    } catch (error) {
      logger.warn({ err: error, chunkId: c.id }, "embed: chunk embedding failed");
    }
  }
  logger.info({ documentId: job.documentId, chunks: rows.length }, "embed: done");
}