-- Workspace SAML 2.0 IdP configuration.
-- Reversible: DROP TABLE IF EXISTS saml_provider;
CREATE TABLE IF NOT EXISTS saml_provider (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES workspace(id),
  entity_id text NOT NULL,
  sso_url text NOT NULL,
  certificate_pem text NOT NULL,
  attribute_mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE saml_provider ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'saml_provider' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON saml_provider
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;
