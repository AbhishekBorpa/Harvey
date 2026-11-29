-- Multi-agent orchestration: parent run links, delegation depth, and handoff graph.
-- Reversible: DROP TABLE IF EXISTS agent_handoff; ALTER TABLE run DROP COLUMN IF EXISTS delegation_depth; ALTER TABLE run DROP COLUMN IF EXISTS parent_run_id;
ALTER TABLE run ADD COLUMN IF NOT EXISTS parent_run_id uuid REFERENCES run(id);
ALTER TABLE run ADD COLUMN IF NOT EXISTS delegation_depth integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS run_parent_run_idx ON run (parent_run_id) WHERE parent_run_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS agent_handoff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  parent_run_id uuid NOT NULL REFERENCES run(id),
  child_run_id uuid NOT NULL REFERENCES run(id),
  from_agent_id uuid NOT NULL,
  to_agent_id uuid NOT NULL,
  task text NOT NULL,
  shared_context jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS agent_handoff_parent_idx ON agent_handoff (workspace_id, parent_run_id);

ALTER TABLE agent_handoff ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'agent_handoff' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON agent_handoff
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;
