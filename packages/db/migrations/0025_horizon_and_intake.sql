CREATE TABLE IF NOT EXISTS horizon_alert (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  title text NOT NULL,
  jurisdiction text NOT NULL,
  regulator text NOT NULL,
  practice_area text NOT NULL,
  significance_score integer NOT NULL DEFAULT 75,
  summary text NOT NULL,
  effective_date text,
  status text NOT NULL DEFAULT 'new',
  linked_matter_id uuid REFERENCES matter(id),
  source_url text,
  created_by uuid REFERENCES "user"(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS horizon_alert_ws_idx ON horizon_alert (workspace_id, status, significance_score DESC);

ALTER TABLE horizon_alert ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'horizon_alert' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON horizon_alert
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS intake_request (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  title text NOT NULL,
  requester_name text NOT NULL,
  requester_email text NOT NULL,
  department text NOT NULL DEFAULT 'Commercial',
  practice_area text NOT NULL DEFAULT 'Commercial',
  urgency text NOT NULL DEFAULT 'normal',
  description text NOT NULL,
  routing_queue text NOT NULL DEFAULT 'General Counsel Queue',
  assigned_user_id uuid REFERENCES "user"(id),
  status text NOT NULL DEFAULT 'new',
  converted_matter_id uuid REFERENCES matter(id),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS intake_request_ws_idx ON intake_request (workspace_id, status, created_at DESC);

ALTER TABLE intake_request ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'intake_request' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON intake_request
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END
$$;
