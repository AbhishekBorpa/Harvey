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
  role: text("role").notNull().default("member"),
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
  leaderUserId: uuid("leader_user_id").references(() => user.id),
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

export const identitySession = pgTable("identity_session", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .references(() => user.id)
    .notNull(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  region: text("region").notNull(),
  traceId: text("trace_id").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
