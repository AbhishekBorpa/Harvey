ALTER TABLE thread ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'private';

CREATE INDEX IF NOT EXISTS thread_visibility_idx ON thread (workspace_id, user_id, visibility);
