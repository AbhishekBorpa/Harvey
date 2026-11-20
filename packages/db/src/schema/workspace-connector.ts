import { pgTable, uuid, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";

export const workspaceConnector = pgTable("workspace_connector", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  name: text("name").notNull(),
  kind: text("kind").notNull(), // API | MCP
  enabled: boolean("enabled").notNull().default(false),
  health: text("health").notNull().default("healthy"), // healthy | degraded | down
  authorisedUsers: text("authorised_users"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});