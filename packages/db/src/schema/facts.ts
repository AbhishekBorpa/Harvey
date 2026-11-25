import { pgTable, uuid, text, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { matter } from "./matter";
import { document } from "./document";
import { user } from "./identity";

export const matterFact = pgTable("matter_fact", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspace.id),
  matterId: uuid("matter_id")
    .notNull()
    .references(() => matter.id),
  documentId: uuid("document_id")
    .notNull()
    .references(() => document.id),
  page: integer("page").notNull().default(1),
  eventDate: text("event_date"),
  sortDate: text("sort_date"),
  factType: text("fact_type").notNull().default("event"), // event | claim | obligation | contradiction
  summary: text("summary").notNull(),
  entities: jsonb("entities").$type<string[]>().notNull().default([]),
  issues: jsonb("issues").$type<string[]>().notNull().default([]),
  conflictStatus: text("conflict_status").notNull().default("none"), // none | conflict | resolved
  conflictNote: text("conflict_note"),
  sourceExcerpt: text("source_excerpt"),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type MatterFact = typeof matterFact.$inferSelect;
export type NewMatterFact = typeof matterFact.$inferInsert;
