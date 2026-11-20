CREATE TABLE IF NOT EXISTS "release_gate" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "version" text NOT NULL,
  "channel" text NOT NULL,
  "status" text DEFAULT 'released' NOT NULL,
  "rollout" integer DEFAULT 100 NOT NULL,
  "held_for" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "content_review" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "kind" text NOT NULL,
  "submitted_by" text NOT NULL,
  "tenant_id" uuid,
  "flag_reason" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
  "decided_at" timestamp with time zone
);
