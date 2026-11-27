import { pgTable, uuid, text, timestamp, jsonb, integer } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";
import { matter } from "./matter";

export const thread = pgTable("thread", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  userId: uuid("user_id")
    .references(() => user.id)
    .notNull(),
  matterId: uuid("matter_id").references(() => matter.id),
  title: text("title").notNull(),
  visibility: text("visibility").notNull().default("private"), // private | shared
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const message = pgTable("message", {
  id: uuid("id").primaryKey().defaultRandom(),
  threadId: uuid("thread_id")
    .references(() => thread.id)
    .notNull(),
  role: text("role").notNull(), // user | assistant
  content: text("content").notNull(),
  citations: jsonb("citations"),
  model: text("model").notNull(),
  tokensIn: integer("tokens_in"),
  tokensOut: integer("tokens_out"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
