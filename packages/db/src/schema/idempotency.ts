import { jsonb, pgTable, text, timestamp, uuid, uniqueIndex } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";

export const idempotencyRecord = pgTable("idempotency_record", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  key: text("key").notNull(),
  method: text("method").notNull(),
  path: text("path").notNull(),
  requestHash: text("request_hash").notNull(),
  responseStatus: text("response_status").notNull(),
  responsePayload: jsonb("response_payload"),
  traceId: text("trace_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  workspaceKey: uniqueIndex("idempotency_record_workspace_key_idx").on(table.workspaceId, table.key),
}));
