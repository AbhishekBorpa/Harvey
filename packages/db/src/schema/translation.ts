import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";
import { document } from "./document";

/** A translation job: either pasted text or an uploaded document, with the
 *  resulting translated document stored back into the Vault. */
export const translation = pgTable("translation", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  sourceDocumentId: uuid("source_document_id").references(() => document.id),
  translatedDocumentId: uuid("translated_document_id").references(() => document.id),
  sourceText: text("source_text"),
  translatedText: text("translated_text"),
  sourceLanguage: text("source_language"),
  targetLanguage: text("target_language").notNull(),
  provider: text("provider").notNull().default("stub"),
  status: text("status").notNull().default("complete"),
  createdBy: uuid("created_by").references(() => user.id).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
