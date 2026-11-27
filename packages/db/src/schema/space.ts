import { pgTable, uuid, text, timestamp, jsonb } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";
import { matter } from "./matter";

export const sharedSpace = pgTable("shared_space", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  matterId: uuid("matter_id").references(() => matter.id),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("matter"), // matter | institutional | client
  status: text("status").notNull().default("active"), // active | archived
  ownerUserId: uuid("owner_user_id").references(() => user.id).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sharedSpaceMember = pgTable("shared_space_member", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").references(() => sharedSpace.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  principalUserId: uuid("principal_user_id").references(() => user.id),
  email: text("email").notNull(),
  name: text("name"),
  role: text("role").notNull().default("guest"), // owner | admin | member | guest
  level: text("level").notNull().default("view"), // view | edit | manage
  status: text("status").notNull().default("invited"), // invited | active | revoked
  invitedBy: uuid("invited_by").references(() => user.id).notNull(),
  invitedAt: timestamp("invited_at", { withTimezone: true }).defaultNow().notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  inviteTokenHash: text("invite_token_hash"),
  inviteExpiresAt: timestamp("invite_expires_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sharedSpaceResource = pgTable("shared_space_resource", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").references(() => sharedSpace.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  resourceType: text("resource_type").notNull(), // matter | document | thread | table | workflow
  resourceId: uuid("resource_id").notNull(),
  level: text("level").notNull().default("view"), // view | edit
  status: text("status").notNull().default("pending"), // pending | approved | revoked
  sharedBy: uuid("shared_by").references(() => user.id).notNull(),
  approvedBy: uuid("approved_by").references(() => user.id),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sharedSpaceApproval = pgTable("shared_space_approval", {
  id: uuid("id").primaryKey().defaultRandom(),
  spaceId: uuid("space_id").references(() => sharedSpace.id).notNull(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  action: text("action").notNull(), // share_resource | invite_member | revoke_resource
  payload: jsonb("payload").notNull(),
  status: text("status").notNull().default("pending"), // pending | approved | rejected
  requestedBy: uuid("requested_by").references(() => user.id).notNull(),
  decidedBy: uuid("decided_by").references(() => user.id),
  reason: text("reason"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sharedSpaceTemplate = pgTable("shared_space_template", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  kind: text("kind").notNull().default("matter"), // matter | institutional | client
  config: jsonb("config").notNull().default({}), // { memberRoles: [], resourceTypes: [], settings: {} }
  createdBy: uuid("created_by").references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
