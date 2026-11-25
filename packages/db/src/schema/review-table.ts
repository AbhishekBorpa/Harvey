import { pgTable, uuid, text, timestamp, jsonb, boolean, integer, bigserial } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";
import { matter } from "./matter";

export const reviewTable = pgTable("review_table", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  matterId: uuid("matter_id").references(() => matter.id),
  name: text("name").notNull(),
  columns: jsonb("columns").notNull().default([]),
  rows: jsonb("rows").notNull().default([]),
  version: integer("version").notNull().default(1),
  createdBy: uuid("created_by").references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const guidanceRule = pgTable("guidance_rule", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reviewTableChange = pgTable("review_table_change", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  tableId: uuid("table_id").references(() => reviewTable.id).notNull(),
  actorId: uuid("actor_id").references(() => user.id).notNull(),
  sequence: bigserial("sequence", { mode: "number" }).notNull(),
  kind: text("kind").notNull(), // rename | column_add | column_update | cell_update | row_add
  payload: jsonb("payload").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reviewTableExtraction = pgTable("review_table_extraction", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  tableId: uuid("table_id").references(() => reviewTable.id).notNull(),
  requestedBy: uuid("requested_by").references(() => user.id).notNull(),
  traceId: text("trace_id").notNull(),
  documentIds: jsonb("document_ids").notNull(),
  status: text("status").notNull().default("queued"),
  totalDocuments: integer("total_documents").notNull(),
  processedDocuments: integer("processed_documents").notNull().default(0),
  error: text("error"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const exportRecord = pgTable("export_record", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  createdBy: uuid("created_by").references(() => user.id).notNull(),
  resourceType: text("resource_type").notNull(), // review_table | draft | document
  resourceId: uuid("resource_id").notNull(),
  format: text("format").notNull(), // csv | json | txt
  status: text("status").notNull().default("awaiting_approval"), // awaiting_approval | approved | rejected | failed | ready
  snapshot: jsonb("snapshot"),
  storageKey: text("storage_key"),
  approvedBy: uuid("approved_by").references(() => user.id),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});