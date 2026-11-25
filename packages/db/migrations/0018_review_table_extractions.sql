CREATE TABLE IF NOT EXISTS "review_table_extraction" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "workspace_id" uuid NOT NULL REFERENCES "workspace"("id"),
  "table_id" uuid NOT NULL REFERENCES "review_table"("id"),
  "requested_by" uuid NOT NULL REFERENCES "user"("id"),
  "trace_id" text NOT NULL,
  "document_ids" jsonb NOT NULL,
  "status" text DEFAULT 'queued' NOT NULL,
  "total_documents" integer NOT NULL,
  "processed_documents" integer DEFAULT 0 NOT NULL,
  "error" text,
  "started_at" timestamp with time zone,
  "finished_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "review_table_extraction_table_created_idx"
  ON "review_table_extraction" ("workspace_id", "table_id", "created_at");
--> statement-breakpoint
ALTER TABLE "review_table_extraction" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS "workspace_isolation" ON "review_table_extraction";
--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "review_table_extraction"
  FOR ALL TO app_user
  USING ("workspace_id" = current_setting('app.current_workspace_id', true)::uuid)
  WITH CHECK ("workspace_id" = current_setting('app.current_workspace_id', true)::uuid);
