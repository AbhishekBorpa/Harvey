-- Legal research sources and query history.
-- Reversible: DROP TABLE IF EXISTS research_query; DROP TABLE IF EXISTS legal_source;
CREATE TABLE IF NOT EXISTS legal_source (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  provider text NOT NULL,
  name text NOT NULL,
  type text NOT NULL,
  jurisdiction text NOT NULL,
  coverage_description text,
  base_url text,
  last_updated timestamptz,
  enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS legal_source_ws_idx
  ON legal_source (workspace_id, jurisdiction, type)
  WHERE deleted_at IS NULL;

ALTER TABLE legal_source ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'legal_source' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON legal_source
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS research_query (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  user_id uuid NOT NULL REFERENCES "user"(id),
  query text NOT NULL,
  jurisdiction text,
  source_types jsonb NOT NULL DEFAULT '[]'::jsonb,
  results_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS research_query_ws_user_idx
  ON research_query (workspace_id, user_id, created_at DESC);

ALTER TABLE research_query ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'research_query' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON research_query
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;
