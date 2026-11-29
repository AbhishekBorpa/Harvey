-- Per-user and optional workspace-level OAuth2 connections for Microsoft 365 & Google.
-- Reversible: DROP TABLE IF EXISTS oauth_connection;
CREATE TABLE IF NOT EXISTS oauth_connection (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  user_id uuid REFERENCES "user"(id),
  scope text NOT NULL DEFAULT 'user',
  provider text NOT NULL,
  scopes text NOT NULL DEFAULT '',
  access_token_encrypted text NOT NULL,
  refresh_token_encrypted text,
  expires_at timestamptz,
  external_account_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS oauth_connection_user_uniq
  ON oauth_connection (workspace_id, user_id, provider)
  WHERE deleted_at IS NULL AND scope = 'user';

CREATE UNIQUE INDEX IF NOT EXISTS oauth_connection_workspace_uniq
  ON oauth_connection (workspace_id, provider)
  WHERE deleted_at IS NULL AND scope = 'workspace';

ALTER TABLE oauth_connection ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'oauth_connection' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON oauth_connection
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;
