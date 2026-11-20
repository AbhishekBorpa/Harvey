import { pgTable, uuid, text, timestamp, jsonb, integer, boolean } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";

export const agent = pgTable("agent", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  name: text("name").notNull(),
  instructions: text("instructions").notNull(),
  config: jsonb("config").notNull(),
  version: integer("version").notNull().default(1),
  status: text("status").notNull().default("draft"), // draft | published | archived
  ownerId: uuid("owner_id")
    .references(() => user.id)
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const agentTrigger = pgTable("agent_trigger", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agent.id)
    .notNull(),
  kind: text("kind").notNull(), // schedule | event
  schedule: text("schedule"), // cron expression
  eventFilter: jsonb("event_filter"),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
