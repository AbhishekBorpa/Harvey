CREATE TABLE IF NOT EXISTS "identity_session" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "workspace_id" uuid NOT NULL,
  "region" text NOT NULL,
  "trace_id" text NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "identity_session_user_id_idx" ON "identity_session" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "identity_session_workspace_id_idx" ON "identity_session" ("workspace_id");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "identity_session"
    ADD CONSTRAINT "identity_session_user_id_user_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."user"("id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "identity_session"
    ADD CONSTRAINT "identity_session_workspace_id_workspace_id_fk"
    FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
