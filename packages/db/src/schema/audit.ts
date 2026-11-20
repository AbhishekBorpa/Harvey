import { pgTable, uuid, text, timestamp, jsonb } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";

export const auditEvent = pgTable("audit_event", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  actorId: uuid("actor_id").references(() => user.id),
  action: text("action").notNull(),
  resourceType: text("resource_type").notNull(),
  resourceId: uuid("resource_id"),
  traceId: text("trace_id").notNull(),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
