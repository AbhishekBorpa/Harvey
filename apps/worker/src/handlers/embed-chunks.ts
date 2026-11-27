import { logger } from "@harvey/shared";
import { createDbClient } from "@harvey/db";
import { chunk } from "@harvey/db";
import { eq } from "drizzle-orm";
import { embedTexts } from "@harvey/models";

export interface EmbedJob {
  documentId: string;
  version: number;
}

export async function embedChunks(job: EmbedJob) {
  const db = createDbClient(process.env["DATABASE_URL"]!);
  const rows = await db.select().from(chunk).where(eq(chunk.documentId, job.documentId));
  const pending = rows.filter((c) => !c.embeddingRef);
  if (pending.length === 0) {
    logger.info({ documentId: job.documentId, chunks: rows.length, embedded: 0 }, "embed: done");
    return;
  }

  let embeddedCount = 0;
  try {
    const vectors = await embedTexts(pending.map((c) => c.text));
    for (let i = 0; i < pending.length; i++) {
      const c = pending[i]!;
      const embedding = vectors[i];
      if (!embedding) continue;
      await db.update(chunk).set({
        embeddingRef: JSON.stringify(embedding),
        embedding,
      }).where(eq(chunk.id, c.id));
      embeddedCount++;
    }
  } catch (error) {
    logger.warn({ err: error, documentId: job.documentId }, "embed: batch embedding failed");
  }
  logger.info({ documentId: job.documentId, chunks: rows.length, embedded: embeddedCount }, "embed: done");
}