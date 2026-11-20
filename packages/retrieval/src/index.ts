import { sql, eq, inArray, and, isNull } from "drizzle-orm";
import { chunk, document } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { filter } from "@harvey/permissions";
import type { Logger } from "@harvey/shared";
import { embedText } from "@harvey/models";

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  documentName: string;
  page: number;
  ord: number;
  text: string;
  score: number;
}

export interface SearchOptions {
  db: DbClient;
  logger: Logger;
  user: { id: string; workspaceId: string };
  matterId?: string;
  query: string;
  limit?: number;
}

export async function search(opts: SearchOptions): Promise<RetrievedChunk[]> {
  const { db, logger, user, query, limit = 8 } = opts;
  if (!query.trim()) return [];

  // Permissions resolve before retrieval: permitted document set first.
  const permittedMatters = opts.matterId
    ? [opts.matterId]
    : (await filter({ db, logger, user, resourceType: "matter", resourceIds: [], action: "read" }));

  // Verify matter access if specified
  if (opts.matterId) {
    const ok = await filter({ db, logger, user, resourceType: "matter", resourceIds: [opts.matterId], action: "read" });
    if (ok.length === 0) return [];
  }

  const docs = permittedMatters.length
    ? await db.select().from(document).where(and(eq(document.workspaceId, user.workspaceId), isNull(document.deletedAt), inArray(document.matterId, permittedMatters)))
    : [];
  const docIds = docs.map((d) => d.id);
  const docNameById = new Map(docs.map((d) => [d.id, d.name]));
  if (docIds.length === 0) return [];

  // Hybrid: tsvector rank + ILIKE fallback, all inside permitted set.
  const res: any = await db.execute(sql`
    SELECT c.id AS chunk_id, c.document_id, c.page, c.ord, c.text,
           ts_rank(to_tsvector('english', c.text), plainto_tsquery('english', ${query})) AS score
    FROM chunk c
    WHERE c.document_id IN (${sql.join(docIds.map((id) => sql`${id}`), sql`, `)})
      AND (to_tsvector('english', c.text) @@ plainto_tsquery('english', ${query})
           OR c.text ILIKE ${"%" + query + "%"})
    ORDER BY score DESC, c.ord ASC
    LIMIT ${limit}
  `);

  const rows = Array.isArray(res) ? res : (res?.rows ?? []);
  const keywordByChunk = new Map<string, number>();
  for (const row of rows) {
    keywordByChunk.set(String(row.chunk_id), Number(row.score ?? 0));
  }

  const embeddedChunks = await db.select({
    id: chunk.id,
    documentId: chunk.documentId,
    page: chunk.page,
    ord: chunk.ord,
    text: chunk.text,
    embeddingRef: chunk.embeddingRef,
  }).from(chunk).where(inArray(chunk.documentId, docIds));

  let queryEmbedding: number[] | null = null;
  try {
    queryEmbedding = await embedText(query);
  } catch (error) {
    logger.warn({ err: error, workspaceId: user.workspaceId }, "retrieval: query embedding unavailable; using keyword search");
  }

  const vectorByChunk = new Map<string, number>();
  if (queryEmbedding) {
    try {
      const queryVector = `[${queryEmbedding.join(",")}]`;
      const vectorResult = await db.execute(sql`
        SELECT c.id AS chunk_id,
               1 - (c.embedding <=> ${queryVector}::vector) AS score
        FROM chunk c
        WHERE c.document_id IN (${sql.join(docIds.map((id) => sql`${id}`), sql`, `)})
          AND c.embedding IS NOT NULL
        ORDER BY c.embedding <=> ${queryVector}::vector
        LIMIT ${limit * 2}
      `);
      const vectorRows = Array.isArray(vectorResult) ? vectorResult : (vectorResult?.rows ?? []);
      for (const row of vectorRows) {
        vectorByChunk.set(String(row.chunk_id), Number(row.score ?? 0));
      }
    } catch (error) {
      logger.warn({ err: error, workspaceId: user.workspaceId }, "retrieval: pgvector query unavailable; using keyword search");
    }
  }

  const candidates = new Map<string, (typeof embeddedChunks)[number]>();
  for (const row of embeddedChunks) {
    if (keywordByChunk.has(row.id) || vectorByChunk.has(row.id)) {
      candidates.set(row.id, row);
    }
  }

  const result: RetrievedChunk[] = [];
  for (const row of candidates.values()) {
    const keywordScore = keywordByChunk.get(row.id) ?? 0;
    const vectorScore = vectorByChunk.get(row.id) ?? 0;
    const score = queryEmbedding
      ? (keywordScore > 0 ? 0.4 * keywordScore : 0) + 0.6 * vectorScore
      : keywordScore;
    result.push({
      chunkId: row.id,
      documentId: row.documentId,
      documentName: docNameById.get(row.documentId) ?? "",
      page: Number(row.page),
      ord: Number(row.ord),
      text: row.text,
      score,
    });
  }
  result.sort((left, right) => right.score - left.score || left.ord - right.ord);
  return result.slice(0, limit);
}