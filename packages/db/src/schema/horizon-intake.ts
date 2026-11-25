import { pgTable, uuid, text, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { matter } from "./matter";
import { user } from "./identity";

export const horizonAlert = pgTable("horizon_alert", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspace.id),
  title: text("title").notNull(),
  jurisdiction: text("jurisdiction").notNull(),
  regulator: text("regulator").notNull(),
  practiceArea: text("practice_area").notNull(),
  significanceScore: integer("significance_score").notNull().default(75),
  summary: text("summary").notNull(),
  effectiveDate: text("effective_date"),
  status: text("status").notNull().default("new"), // new | reviewing | actioned | dismissed
  linkedMatterId: uuid("linked_matter_id").references(() => matter.id),
  sourceUrl: text("source_url"),
  createdBy: uuid("created_by").references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const intakeRequest = pgTable("intake_request", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspace.id),
  title: text("title").notNull(),
  requesterName: text("requester_name").notNull(),
  requesterEmail: text("requester_email").notNull(),
  department: text("department").notNull().default("Commercial"),
  practiceArea: text("practice_area").notNull().default("Commercial"),
  urgency: text("urgency").notNull().default("normal"), // low | normal | high | critical
  description: text("description").notNull(),
  routingQueue: text("routing_queue").notNull().default("General Counsel Queue"),
  assignedUserId: uuid("assigned_user_id").references(() => user.id),
  status: text("status").notNull().default("new"), // new | triaged | in_progress | converted | closed
  convertedMatterId: uuid("converted_matter_id").references(() => matter.id),
  metadata: jsonb("metadata").$type<Record<string, string>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type HorizonAlert = typeof horizonAlert.$inferSelect;
export type IntakeRequest = typeof intakeRequest.$inferSelect;
