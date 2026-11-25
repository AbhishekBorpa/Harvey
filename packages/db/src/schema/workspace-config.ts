import { pgTable, uuid, jsonb, timestamp } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";

export const workspaceConfig = pgTable("workspace_config", {
  workspaceId: uuid("workspace_id")
    .primaryKey()
    .references(() => workspace.id),
  billing: jsonb("billing").$type<Record<string, string>>().notNull().default({}),
  security: jsonb("security").$type<Record<string, string>>().notNull().default({}),
  dataRetention: jsonb("data_retention").$type<Record<string, string>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
