-- Index for matter-scoped upload deduplication.
-- Reversible: DROP INDEX IF EXISTS document_hash_lookup_idx;
CREATE INDEX IF NOT EXISTS document_hash_lookup_idx
  ON document (workspace_id, matter_id, hash)
  WHERE deleted_at IS NULL;
