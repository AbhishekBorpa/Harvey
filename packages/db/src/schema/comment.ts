import { pgTable, uuid, text, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { matter } from "./matter";
import { document } from "./document";
import { user } from "./identity";

export const documentComment = pgTable("document_comment", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  matterId: uuid("matter_id").references(() => matter.id).notNull(),
  documentId: uuid("document_id").references(() => document.id).notNull(),
  version: integer("version").notNull().default(1),
  page: integer("page").notNull().default(1),
  parentCommentId: uuid("parent_comment_id"),
  anchor: jsonb("anchor").$type<Record<string, unknown>>().notNull().default({}),
  body: text("body").notNull(),
  mentions: jsonb("mentions").$type<string[]>().notNull().default([]),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => user.id).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const notification = pgTable("notification", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  userId: uuid("user_id").references(() => user.id).notNull(),
  kind: text("kind").notNull(), // mention | comment_reply | approval_requested
  title: text("title").notNull(),
  body: text("body").notNull(),
  resourceType: text("resource_type").notNull(),
  resourceId: uuid("resource_id"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
