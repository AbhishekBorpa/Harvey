import { customType, pgTable, uuid, text, timestamp, integer } from "drizzle-orm/pg-core";
import { matter } from "./matter";
import { clientMatter } from "./client-matter";

export const vector1536 = customType<{ data: number[]; driverData: string }>({
  dataType: () => "vector(1536)",
  toDriver: (value) => `[${value.join(",")}]`,
  fromDriver: (value) => {
    if (typeof value !== "string") return [];
    try {
      return JSON.parse(value) as number[];
    } catch {
      return [];
    }
  },
});

export const document = pgTable("document", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull(),
  matterId: uuid("matter_id")
    .references(() => matter.id)
    .notNull(),
  clientMatterId: uuid("client_matter_id").references(() => clientMatter.id),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  documentType: text("document_type").notNull().default("source"),
  size: integer("size").notNull(),
  hash: text("hash").notNull(),
  currentVersion: integer("current_version").notNull().default(1),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const documentVersion = pgTable("document_version", {
  id: uuid("id").primaryKey().defaultRandom(),
  documentId: uuid("document_id")
    .references(() => document.id)
    .notNull(),
  version: integer("version").notNull(),
  storageKey: text("storage_key").notNull(),
  extractedText: text("extracted_text"),
  pageCount: integer("page_count"),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const chunk = pgTable("chunk", {
  id: uuid("id").primaryKey().defaultRandom(),
  documentId: uuid("document_id")
    .references(() => document.id)
    .notNull(),
  version: integer("version").notNull(),
  page: integer("page").notNull(),
  ord: integer("ord").notNull(),
  text: text("text").notNull(),
  embeddingRef: text("embedding_ref"),
  embedding: vector1536("embedding"),
});
