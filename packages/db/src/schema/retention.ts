import { pgTable, uuid, text, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";

/** Retention policy scoped to the workspace, a Vault/matter, or a client matter.
 *  Most-specific scope wins: client_matter > matter > workspace. */
export const retentionPolicy = pgTable("retention_policy", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  scopeType: text("scope_type").notNull(), // workspace | matter | client_matter
  scopeId: uuid("scope_id"),
  retentionDays: integer("retention_days").notNull().default(2555),
  litigationHold: boolean("litigation_hold").notNull().default(false),
  description: text("description"),
  createdBy: uuid("created_by").references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
