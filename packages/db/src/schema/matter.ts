import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";

export const matter = pgTable("matter", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  name: text("name").notNull(),
  client: text("client").notNull(),
  number: text("number").notNull(),
  status: text("status").notNull().default("active"),
  leadUserId: uuid("lead_user_id").references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const matterWall = pgTable("matter_wall", {
  id: uuid("id").primaryKey().defaultRandom(),
  matterId: uuid("matter_id").references(() => matter.id).notNull(),
  principalType: text("principal_type").notNull(), // user | group
  principalId: uuid("principal_id").notNull(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const matterAcl = pgTable("matter_acl", {
  id: uuid("id").primaryKey().defaultRandom(),
  matterId: uuid("matter_id")
    .references(() => matter.id)
    .notNull(),
  principalType: text("principal_type").notNull(), // user | group
  principalId: uuid("principal_id").notNull(),
  level: text("level").notNull(), // view | edit | manage
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
