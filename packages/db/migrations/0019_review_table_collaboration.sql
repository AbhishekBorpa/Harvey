ALTER TABLE "review_table"
  ADD COLUMN IF NOT EXISTS "version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE "review_table_change"
  ADD COLUMN IF NOT EXISTS "sequence" bigserial;
--> statement-breakpoint
ALTER TABLE "review_table_change"
  ALTER COLUMN "sequence" SET NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "review_table_change_sequence_uq"
  ON "review_table_change" ("sequence");
