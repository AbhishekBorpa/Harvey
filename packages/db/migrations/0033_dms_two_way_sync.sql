-- Two-way DMS sync mappings and DMS-originated ACL grants.
-- Reversible: DROP TABLE IF EXISTS dms_acl_grant; DROP TABLE IF EXISTS dms_sync_mapping;
CREATE TABLE IF NOT EXISTS dms_sync_mapping (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  matter_id uuid NOT NULL REFERENCES matter(id),
  document_id uuid NOT NULL REFERENCES document(id),
  provider text NOT NULL,
  external_id text NOT NULL,
  external_version text,
  local_version integer NOT NULL DEFAULT 1,
  last_synced_hash text,
  conflict_status text NOT NULL DEFAULT 'none',
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS dms_sync_mapping_ext_uniq
  ON dms_sync_mapping (workspace_id, provider, external_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS dms_sync_mapping_doc_idx
  ON dms_sync_mapping (workspace_id, document_id)
  WHERE deleted_at IS NULL;

ALTER TABLE dms_sync_mapping ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'dms_sync_mapping' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON dms_sync_mapping
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS dms_acl_grant (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  matter_id uuid NOT NULL REFERENCES matter(id),
  provider text NOT NULL,
  external_principal text NOT NULL,
  principal_type text NOT NULL,
  principal_id uuid NOT NULL,
  level text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS dms_acl_grant_uniq
  ON dms_acl_grant (workspace_id, matter_id, provider, principal_type, principal_id);

ALTER TABLE dms_acl_grant ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'dms_acl_grant' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON dms_acl_grant
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;
