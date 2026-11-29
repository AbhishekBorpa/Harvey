-- Document comments, annotations, @mentions, and user notifications.
-- Reversible: DROP TABLE IF EXISTS notification; DROP TABLE IF EXISTS document_comment;
CREATE TABLE IF NOT EXISTS document_comment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  matter_id uuid NOT NULL REFERENCES matter(id),
  document_id uuid NOT NULL REFERENCES document(id),
  version integer NOT NULL DEFAULT 1,
  page integer NOT NULL DEFAULT 1,
  parent_comment_id uuid REFERENCES document_comment(id),
  anchor jsonb NOT NULL DEFAULT '{}'::jsonb,
  body text NOT NULL,
  mentions jsonb NOT NULL DEFAULT '[]'::jsonb,
  resolved_at timestamptz,
  created_by uuid NOT NULL REFERENCES "user"(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS document_comment_doc_idx
  ON document_comment (workspace_id, document_id, created_at)
  WHERE deleted_at IS NULL;

ALTER TABLE document_comment ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'document_comment' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON document_comment
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS notification (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  user_id uuid NOT NULL REFERENCES "user"(id),
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notification_user_unread_idx
  ON notification (workspace_id, user_id, created_at DESC)
  WHERE read_at IS NULL;

ALTER TABLE notification ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'notification' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON notification
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;
