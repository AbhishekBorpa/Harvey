import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";

/** A client matter from the firm's DMS (iManage/NetDocuments), distinct from the
 *  Vault matter a document is stored in. A single Vault can hold files from
 *  several client matters, each with its own ethical wall. */
export const clientMatter = pgTable("client_matter", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  client: text("client").notNull(),
  name: text("name").notNull(),
  number: text("number"),
  source: text("source").notNull().default("local"), // local | imange | netdocuments | intapp
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** An ethical wall on a client matter. Walled principals cannot see any document
 *  tagged with that client matter, regardless of their access to the Vault. */
export const clientMatterWall = pgTable("client_matter_wall", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientMatterId: uuid("client_matter_id").references(() => clientMatter.id, { onDelete: "cascade" }).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  principalType: text("principal_type").notNull(), // user | group
  principalId: uuid("principal_id").notNull(),
  reason: text("reason").notNull(),
  createdBy: uuid("created_by").references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
