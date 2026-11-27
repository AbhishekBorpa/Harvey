CREATE TABLE IF NOT EXISTS client_matter (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  client text NOT NULL,
  name text NOT NULL,
  number text,
  source text NOT NULL DEFAULT 'local',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS client_matter_ws_idx ON client_matter (workspace_id, client, name);

ALTER TABLE client_matter ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'client_matter' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON client_matter
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS client_matter_wall (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_matter_id uuid NOT NULL REFERENCES client_matter(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  principal_type text NOT NULL,
  principal_id uuid NOT NULL,
  reason text NOT NULL,
  created_by uuid REFERENCES "user"(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS client_matter_wall_cm_idx ON client_matter_wall (client_matter_id);
CREATE INDEX IF NOT EXISTS client_matter_wall_principal_idx ON client_matter_wall (workspace_id, principal_type, principal_id);

ALTER TABLE client_matter_wall ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'client_matter_wall' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON client_matter_wall
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END
$$;

ALTER TABLE document ADD COLUMN IF NOT EXISTS client_matter_id uuid REFERENCES client_matter(id);

CREATE INDEX IF NOT EXISTS document_client_matter_idx ON document (client_matter_id);
