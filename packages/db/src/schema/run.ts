import { pgTable, uuid, text, timestamp, jsonb, integer, real } from "drizzle-orm/pg-core";
import { workspace } from "./workspace";

export const workflow = pgTable("workflow", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  name: text("name").notNull(),
  definition: jsonb("definition").notNull(),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const run = pgTable("run", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  kind: text("kind").notNull(), // workflow | agent
  refId: uuid("ref_id").notNull(),
  status: text("status").notNull(), // pending | running | completed | failed | cancelled
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  cost: real("cost"),
  error: text("error"),
  parentRunId: uuid("parent_run_id"),
  delegationDepth: integer("delegation_depth").notNull().default(0),
});

export const runStep = pgTable("run_step", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id")
    .references(() => run.id)
    .notNull(),
  ord: integer("ord").notNull(),
  name: text("name").notNull(),
  status: text("status").notNull(),
  input: jsonb("input"),
  output: jsonb("output"),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const approval = pgTable("approval", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id")
    .references(() => run.id)
    .notNull(),
  action: text("action").notNull(),
  payload: jsonb("payload").notNull(),
  status: text("status").notNull(), // pending | approved | rejected
  decidedBy: uuid("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const agentHandoff = pgTable("agent_handoff", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .references(() => workspace.id)
    .notNull(),
  parentRunId: uuid("parent_run_id")
    .references(() => run.id)
    .notNull(),
  childRunId: uuid("child_run_id")
    .references(() => run.id)
    .notNull(),
  fromAgentId: uuid("from_agent_id").notNull(),
  toAgentId: uuid("to_agent_id").notNull(),
  task: text("task").notNull(),
  sharedContext: jsonb("shared_context").notNull().default({}),
  status: text("status").notNull().default("pending"), // pending | completed | failed
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
