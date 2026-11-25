CREATE TABLE IF NOT EXISTS "user_memory" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspace"("id"),
  "user_id" uuid NOT NULL REFERENCES "user"("id"),
  "category" text DEFAULT 'drafting' NOT NULL,
  "content" text NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "user_memory" ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY workspace_isolation ON "user_memory"
    USING (workspace_id = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
