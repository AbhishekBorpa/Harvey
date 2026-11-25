ALTER TABLE "shared_space_member"
  ADD COLUMN IF NOT EXISTS "invite_token_hash" text;
--> statement-breakpoint
ALTER TABLE "shared_space_member"
  ADD COLUMN IF NOT EXISTS "invite_expires_at" timestamp with time zone;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "shared_space_member_invite_token_hash_uq"
  ON "shared_space_member" ("invite_token_hash")
  WHERE "invite_token_hash" IS NOT NULL;
