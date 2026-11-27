CREATE TABLE IF NOT EXISTS shared_space_template (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  name text NOT NULL,
  description text,
  kind text NOT NULL DEFAULT 'matter',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES "user"(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS shared_space_template_ws_idx ON shared_space_template (workspace_id, created_at DESC);

ALTER TABLE shared_space_template ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'shared_space_template' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON shared_space_template
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;
