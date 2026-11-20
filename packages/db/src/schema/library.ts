import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";

export const libraryItem = pgTable("library_item", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  kind: text("kind").notNull(), // prompt | playbook | template | workflow | agent
  title: text("title").notNull(),
  body: text("body").notNull(),
  publishedBy: uuid("published_by").references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});