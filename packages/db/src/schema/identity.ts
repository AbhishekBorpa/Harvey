import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";

export const user = pgTable("user", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  status: text("status").notNull().default("active"),
  idpSubject: text("idp_subject").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const group = pgTable("group", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  name: text("name").notNull(),
  source: text("source").notNull().default("local"), // local | scim
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const groupMember = pgTable("group_member", {
  groupId: uuid("group_id")
    .references(() => group.id)
    .notNull(),
  userId: uuid("user_id")
    .references(() => user.id)
    .notNull(),
});
