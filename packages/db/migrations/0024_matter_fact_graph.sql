CREATE TABLE IF NOT EXISTS matter_fact (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  matter_id uuid NOT NULL REFERENCES matter(id),
  document_id uuid NOT NULL REFERENCES document(id),
  page integer NOT NULL DEFAULT 1,
  event_date text,
  sort_date text,
  fact_type text NOT NULL DEFAULT 'event',
  summary text NOT NULL,
  entities jsonb NOT NULL DEFAULT '[]'::jsonb,
  issues jsonb NOT NULL DEFAULT '[]'::jsonb,
  conflict_status text NOT NULL DEFAULT 'none',
  conflict_note text,
  source_excerpt text,
  created_by uuid NOT NULL REFERENCES "user"(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS matter_fact_matter_idx ON matter_fact (workspace_id, matter_id, sort_date);

ALTER TABLE matter_fact ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'matter_fact' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON matter_fact
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END
$$;
