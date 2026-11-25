ALTER TABLE "document"
  ADD COLUMN IF NOT EXISTS "document_type" text NOT NULL DEFAULT 'source';
