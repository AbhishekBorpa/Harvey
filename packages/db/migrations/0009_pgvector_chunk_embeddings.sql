ALTER TABLE "chunk" ADD COLUMN IF NOT EXISTS "embedding" vector(1536);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chunk_embedding_hnsw_idx"
  ON "chunk" USING hnsw ("embedding" vector_cosine_ops);
