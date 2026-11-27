CREATE TABLE IF NOT EXISTS retention_policy (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  scope_type text NOT NULL,
  scope_id uuid,
  retention_days integer NOT NULL DEFAULT 2555,
  litigation_hold boolean NOT NULL DEFAULT false,
  description text,
  created_by uuid REFERENCES "user"(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS retention_policy_scope_idx ON retention_policy (workspace_id, scope_type, COALESCE(scope_id, '00000000-0000-0000-0000-000000000000'::uuid));

ALTER TABLE retention_policy ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'retention_policy' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON retention_policy
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END
$$;
