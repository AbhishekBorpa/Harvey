import { pgTable, uuid, text, timestamp, boolean, jsonb } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";

export const samlProvider = pgTable("saml_provider", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull().unique(),
  entityId: text("entity_id").notNull(),
  ssoUrl: text("sso_url").notNull(),
  certificatePem: text("certificate_pem").notNull(),
  attributeMapping: jsonb("attribute_mapping").$type<Record<string, string>>().notNull().default({}),
  enabled: boolean("enabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
