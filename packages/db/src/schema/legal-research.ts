import { pgTable, uuid, text, timestamp, boolean, integer, jsonb } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { user } from "./identity";

export const legalSource = pgTable("legal_source", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  provider: text("provider").notNull(), // lexisnexis | westlaw | edgar | custom
  name: text("name").notNull(),
  type: text("type").notNull(), // case_law | statute | regulation | sec
  jurisdiction: text("jurisdiction").notNull(),
  coverageDescription: text("coverage_description"),
  baseUrl: text("base_url"),
  lastUpdated: timestamp("last_updated", { withTimezone: true }),
  enabled: boolean("enabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const researchQuery = pgTable("research_query", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").references(() => workspace.id).notNull(),
  userId: uuid("user_id").references(() => user.id).notNull(),
  query: text("query").notNull(),
  jurisdiction: text("jurisdiction"),
  sourceTypes: jsonb("source_types").$type<string[]>().notNull().default([]),
  resultsCount: integer("results_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
