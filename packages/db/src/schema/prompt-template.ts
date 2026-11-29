import { pgTable, uuid, text, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";

export const promptTemplate = pgTable("prompt_template", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  slug: text("slug").notNull(),
  version: integer("version").notNull().default(1),
  systemPrompt: text("system_prompt").notNull(),
  userTemplate: text("user_template").notNull().default(""),
  active: boolean("active").notNull().default(false),
  createdBy: uuid("created_by").references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
