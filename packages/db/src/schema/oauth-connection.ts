import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";

export const oauthConnection = pgTable("oauth_connection", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  userId: uuid("user_id").references(() => user.id),
  scope: text("scope").notNull().default("user"), // user | workspace
  provider: text("provider").notNull(), // microsoft365 | google
  scopes: text("scopes").notNull().default(""),
  accessTokenEncrypted: text("access_token_encrypted").notNull(),
  refreshTokenEncrypted: text("refresh_token_encrypted"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  externalAccountEmail: text("external_account_email"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});
