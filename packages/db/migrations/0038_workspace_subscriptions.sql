-- Workspace subscription and Stripe billing state.
-- Reversible: DROP TABLE IF EXISTS workspace_subscription;
CREATE TABLE IF NOT EXISTS workspace_subscription (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES workspace(id),
  plan_id uuid REFERENCES plan(id),
  stripe_customer_id text,
  stripe_subscription_id text,
  status text NOT NULL DEFAULT 'trialing',
  seat_limit integer NOT NULL DEFAULT 10,
  current_period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS workspace_subscription_stripe_idx
  ON workspace_subscription (stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;

ALTER TABLE workspace_subscription ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'workspace_subscription' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON workspace_subscription
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;
