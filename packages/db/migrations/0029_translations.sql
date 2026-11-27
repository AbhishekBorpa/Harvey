CREATE TABLE IF NOT EXISTS translation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  source_document_id uuid REFERENCES document(id),
  translated_document_id uuid REFERENCES document(id),
  source_text text,
  translated_text text,
  source_language text,
  target_language text NOT NULL,
  provider text NOT NULL DEFAULT 'stub',
  status text NOT NULL DEFAULT 'complete',
  created_by uuid NOT NULL REFERENCES "user"(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS translation_ws_idx ON translation (workspace_id, created_at DESC);

ALTER TABLE translation ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'translation' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON translation
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END
$$;
