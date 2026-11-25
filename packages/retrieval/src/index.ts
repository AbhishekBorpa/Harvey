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
  version?: number;
}

/**
 * Rerank candidates using a lexical proximity score blended with the hybrid
 * score. This is a lightweight cross-check: chunks that contain more query
 * terms, in closer proximity, score higher. It runs after the hybrid search
 * and before the final limit is applied.
 */
function lexicalRerank(query: string, candidates: RetrievedChunk[]): RetrievedChunk[] {
  const terms = query.toLowerCase().split(/\s+/).filter((term) => term.length > 2);
  if (terms.length === 0) return candidates;

  const scored = candidates.map((candidate) => {
    const text = candidate.text.toLowerCase();
    let hits = 0;
    let proximity = 0;
    let lastIndex = -1;

    for (const term of terms) {
      const index = text.indexOf(term);
      if (index >= 0) {
        hits += 1;
        if (lastIndex >= 0) {
          proximity += Math.max(0, 1 - (index - lastIndex) / 200);
        }
        lastIndex = index;
      }
    }

    const coverage = hits / terms.length;
    const proximityScore = terms.length > 1 ? proximity / (terms.length - 1) : 0;
    const rerankScore = 0.6 * coverage + 0.4 * proximityScore;

    return { ...candidate, score: candidate.score * 0.7 + rerankScore * 0.3 };
  });

  return scored.sort((left, right) => right.score - left.score || left.ord - right.ord);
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

  const permittedDocumentIds = await filter({
    db,
    logger,
    user,
    resourceType: "document",
    resourceIds: [],
    action: "read",
  });
  if (permittedDocumentIds.length === 0) return [];

  const docs = await db.select().from(document).where(and(
    eq(document.workspaceId, user.workspaceId),
    isNull(document.deletedAt),
    inArray(document.id, permittedDocumentIds),
    ...(opts.matterId ? [eq(document.matterId, opts.matterId)] : []),
  ));
  const docIds = docs.map((d) => d.id);
  const docNameById = new Map(docs.map((d) => [d.id, d.name]));
  if (docIds.length === 0) return [];

  // Hybrid: tsvector rank + term fallback, all inside permitted set.
  // websearch_to_tsquery uses OR semantics for natural-language questions, so a
  // question like "what are the liability clauses?" still matches chunks that
  // contain only some of the terms. plainto_tsquery (AND) misses those.
  const significantTerms = query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.replace(/[^a-z0-9]/g, ""))
    .filter((term) => term.length > 2)
    .slice(0, 8);

  const ilikePatterns = significantTerms.map((term) => `%${term}%`);
  const termClause = ilikePatterns.length
    ? sql.join(ilikePatterns.map((pattern) => sql`c.text ILIKE ${pattern}`), sql` OR `)
    : sql`false`;

  const res: any = await db.execute(sql`
    SELECT c.id AS chunk_id, c.document_id, c.page, c.ord, c.text,
           ts_rank(to_tsvector('english', c.text), websearch_to_tsquery('english', ${query})) AS score
    FROM chunk c
    WHERE c.document_id IN (${sql.join(docIds.map((id) => sql`${id}`), sql`, `)})
      AND (to_tsvector('english', c.text) @@ websearch_to_tsquery('english', ${query})
           OR ${termClause})
    ORDER BY score DESC, c.ord ASC
    LIMIT ${limit * 2}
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
    version: chunk.version,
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
      version: row.version != null ? Number(row.version) : undefined,
      score,
    });
  }
  result.sort((left, right) => right.score - left.score || left.ord - right.ord);
  return lexicalRerank(query, result.slice(0, limit * 2)).slice(0, limit);
}