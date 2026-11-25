import { pgTable, uuid, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";

export const userMemory = pgTable("user_memory", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  userId: uuid("user_id").references(() => user.id).notNull(),
  category: text("category").notNull().default("drafting"), // drafting | jurisdiction | citation | terminology | formatting
  content: text("content").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
