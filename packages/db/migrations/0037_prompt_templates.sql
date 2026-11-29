-- Versioned workspace prompt templates with single active version per slug.
-- Reversible: DROP TABLE IF EXISTS prompt_template;
CREATE TABLE IF NOT EXISTS prompt_template (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  slug text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  system_prompt text NOT NULL,
  user_template text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES "user"(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS prompt_template_ws_slug_ver_uniq
  ON prompt_template (workspace_id, slug, version);

CREATE UNIQUE INDEX IF NOT EXISTS prompt_template_active_uniq
  ON prompt_template (workspace_id, slug)
  WHERE active = true;

ALTER TABLE prompt_template ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'prompt_template' AND policyname = 'workspace_isolation'
  ) THEN
    CREATE POLICY workspace_isolation ON prompt_template
      USING (workspace_id = current_setting('app.current_workspace_id', true)::uuid)
      WITH CHECK (workspace_id = current_setting('app.current_workspace_id', true)::uuid);
  END IF;
END $$;
