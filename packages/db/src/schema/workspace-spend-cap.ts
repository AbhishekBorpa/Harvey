import { pgTable, uuid, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";

export const workspaceSpendCap = pgTable("workspace_spend_cap", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  period: text("period").notNull(), // daily | monthly
  limitUsd: text("limit_usd").notNull(),
  action: text("action").notNull().default("warn"), // warn | stop
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
