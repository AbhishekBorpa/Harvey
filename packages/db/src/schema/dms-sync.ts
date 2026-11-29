import { pgTable, uuid, text, timestamp, integer } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { matter } from "./matter";
import { document } from "./document";

export const dmsSyncMapping = pgTable("dms_sync_mapping", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  matterId: uuid("matter_id").references(() => matter.id).notNull(),
  documentId: uuid("document_id").references(() => document.id).notNull(),
  provider: text("provider").notNull(), // imanage | netdocuments
  externalId: text("external_id").notNull(),
  externalVersion: text("external_version"),
  localVersion: integer("local_version").notNull().default(1),
  lastSyncedHash: text("last_synced_hash"),
  conflictStatus: text("conflict_status").notNull().default("none"), // none | conflict | resolved
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const dmsAclGrant = pgTable("dms_acl_grant", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  matterId: uuid("matter_id").references(() => matter.id).notNull(),
  provider: text("provider").notNull(), // imanage | netdocuments
  externalPrincipal: text("external_principal").notNull(),
  principalType: text("principal_type").notNull(), // user | group
  principalId: uuid("principal_id").notNull(),
  level: text("level").notNull(), // view | edit | manage
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
