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
  const keywordRankByChunk = new Map<string, number>();
  const keywordScoreByChunk = new Map<string, number>();
  rows.forEach((row: { chunk_id: string; score?: number }, idx: number) => {
    const chunkId = String(row.chunk_id);
    keywordRankByChunk.set(chunkId, idx + 1);
    keywordScoreByChunk.set(chunkId, Number(row.score ?? 0));
  });

  let queryEmbedding: number[] | null = null;
  try {
    queryEmbedding = await embedText(query);
  } catch (error) {
    logger.warn({ err: error, workspaceId: user.workspaceId }, "retrieval: query embedding unavailable; using keyword search");
  }

  const vectorRankByChunk = new Map<string, number>();
  const vectorScoreByChunk = new Map<string, number>();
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
      vectorRows.forEach((row: { chunk_id: string; score?: number }, idx: number) => {
        const chunkId = String(row.chunk_id);
        vectorRankByChunk.set(chunkId, idx + 1);
        vectorScoreByChunk.set(chunkId, Number(row.score ?? 0));
      });
    } catch (error) {
      logger.warn({ err: error, workspaceId: user.workspaceId }, "retrieval: pgvector query unavailable; using keyword search");
    }
  }

  const matchedIds = [...new Set([...keywordRankByChunk.keys(), ...vectorRankByChunk.keys()])];
  if (matchedIds.length === 0) return [];

  const candidateChunks = await db.select({
    id: chunk.id,
    documentId: chunk.documentId,
    page: chunk.page,
    ord: chunk.ord,
    text: chunk.text,
    version: chunk.version,
    embeddingRef: chunk.embeddingRef,
  }).from(chunk).where(inArray(chunk.id, matchedIds));

  // Reciprocal Rank Fusion (RRF, k=60) + raw score tie-breaker so keyword and
  // vector results combine cleanly without scale mismatch.
  const RRF_K = 60;
  const result: RetrievedChunk[] = [];
  for (const row of candidateChunks) {
    const kwRank = keywordRankByChunk.get(row.id);
    const vecRank = vectorRankByChunk.get(row.id);
    const rrfScore =
      (kwRank !== undefined ? 1 / (RRF_K + kwRank) : 0) +
      (vecRank !== undefined ? 1 / (RRF_K + vecRank) : 0);
    const rawTieBreaker = 0.4 * (keywordScoreByChunk.get(row.id) ?? 0) + 0.6 * (vectorScoreByChunk.get(row.id) ?? 0);
    const score = rrfScore * 10 + rawTieBreaker * 0.1;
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

export {
  verifyAnswerClaims,
  type ClaimVerificationStatus,
  type VerificationSource,
  type ClaimVerificationItem,
  type AnswerVerificationReport,
} from "./verify";
