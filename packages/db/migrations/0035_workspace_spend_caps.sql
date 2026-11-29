-- Workspace-scoped AI spend caps for cost control.
-- Reversible: DROP TABLE IF EXISTS workspace_spend_cap;
CREATE TABLE IF NOT EXISTS workspace_spend_cap (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  period text NOT NULL,
  limit_usd text NOT NULL,
  action text NOT NULL DEFAULT 'warn',
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS workspace_spend_cap_ws_period_uniq
  ON workspace_spend_cap (workspace_id, period);

ALTER TABLE workspace_spend_cap ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'workspace_spend_cap' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON workspace_spend_cap
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;
