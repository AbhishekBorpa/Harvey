CREATE TABLE IF NOT EXISTS "idempotency_record" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL,
  "key" text NOT NULL,
  "method" text NOT NULL,
  "path" text NOT NULL,
  "request_hash" text NOT NULL,
  "response_status" text NOT NULL,
  "response_payload" jsonb,
  "trace_id" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idempotency_record_workspace_key_idx"
  ON "idempotency_record" ("workspace_id", "key");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "idempotency_record"
    ADD CONSTRAINT "idempotency_record_workspace_id_workspace_id_fk"
    FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
