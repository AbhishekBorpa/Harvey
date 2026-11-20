import { pgTable, uuid, text, timestamp, jsonb, integer, boolean } from "drizzle-orm/pg-core";

export const tenant = pgTable("tenant", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  region: text("region").notNull().default("us-east-1"),
  planId: uuid("plan_id"),
  status: text("status").notNull().default("active"), // trial | active | suspended | archived | deleted
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  graceUntil: timestamp("grace_until", { withTimezone: true }),
});

export const tenantDomain = pgTable("tenant_domain", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .references(() => tenant.id)
    .notNull(),
  domain: text("domain").notNull().unique(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const plan = pgTable("plan", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(), // Trial | Team | Firm | Enterprise
  priceSeatMonth: integer("price_seat_month").notNull().default(0),
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const entitlement = pgTable("entitlement", {
  id: uuid("id").primaryKey().defaultRandom(),
  planId: uuid("plan_id")
    .references(() => plan.id)
    .notNull(),
  key: text("key").notNull(), // assistant, vault, workflows, agents, ...
  value: text("value").notNull(), // bool ("true"/"false") or limit number
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tenantOverride = pgTable("tenant_override", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .references(() => tenant.id)
    .notNull(),
  key: text("key").notNull(),
  value: text("value").notNull(),
  reason: text("reason").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const adminAudit = pgTable("admin_audit", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: text("actor_id").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id"),
  reason: text("reason").notNull(),
  payload: jsonb("payload"),
  traceId: text("trace_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// --- Phase 2: usage & cost ---
export const usageEvent = pgTable("usage_event", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").references(() => tenant.id).notNull(),
  kind: text("kind").notNull(), // tokens_in, tokens_out, model_cost, storage, runs, seats, api_calls
  quantity: integer("quantity").notNull().default(0),
  costUsd: text("cost_usd").notNull().default("0"),
  model: text("model"),
  traceId: text("trace_id"),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
});

export const usageRollup = pgTable("usage_rollup", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").references(() => tenant.id).notNull(),
  day: text("day").notNull(), // YYYY-MM-DD
  kind: text("kind").notNull(),
  quantity: integer("quantity").notNull().default(0),
  costUsd: text("cost_usd").notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const spendCap = pgTable("spend_cap", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").references(() => tenant.id).notNull(),
  period: text("period").notNull(), // daily | monthly
  limitUsd: text("limit_usd").notNull(),
  action: text("action").notNull().default("warn"), // warn | stop
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// --- Phase 3: models ---
export const model = pgTable("model", {
  id: text("id").primaryKey(), // provider/model slug
  provider: text("provider").notNull(),
  name: text("name").notNull(),
  context: integer("context").notNull().default(0),
  costIn: text("cost_in").notNull().default("0"),
  costOut: text("cost_out").notNull().default("0"),
  status: text("status").notNull().default("ga"), // ga | preview | deprecated | killed
  latencyClass: text("latency_class").notNull().default("standard"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const routingRule = pgTable("routing_rule", {
  id: uuid("id").primaryKey().defaultRandom(),
  task: text("task").notNull().unique(), // reason | extract | draft | summarise | verify
  chain: jsonb("chain").notNull(), // ordered array of model ids
  updatedBy: text("updated_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// --- Phase 4: connectors ---
export const connector = pgTable("connector", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").notNull(), // API | MCP
  scopes: jsonb("scopes"),
  status: text("status").notNull().default("ga"),
  partnerRef: text("partner_ref"),
  docsUrl: text("docs_url"),
  globalEnabled: boolean("global_enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const connectorTenant = pgTable("connector_tenant", {
  id: uuid("id").primaryKey().defaultRandom(),
  connectorId: text("connector_id").references(() => connector.id).notNull(),
  tenantId: uuid("tenant_id").references(() => tenant.id).notNull(),
  enabled: boolean("enabled").notNull().default(false),
  enabledBy: text("enabled_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// --- Phase 6: support ---
export const supportSession = pgTable("support_session", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").references(() => tenant.id).notNull(),
  requestedBy: text("requested_by").notNull(),
  approvedBy: text("approved_by"),
  scope: text("scope").notNull().default("read"), // read | full
  reason: text("reason").notNull(),
  status: text("status").notNull().default("requested"), // requested | approved | active | expired | rejected
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// --- Phase 7: feature flags ---
export const featureFlag = pgTable("feature_flag", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull(),
  scope: text("scope").notNull().default("global"), // global | plan | tenant
  scopeRef: text("scope_ref"),
  enabled: boolean("enabled").notNull().default(false),
  rollout: integer("rollout").notNull().default(100),
  owner: text("owner"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// --- Phase 5: incidents ---
export const incident = pgTable("incident", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  severity: text("severity").notNull().default("minor"), // minor | major | critical
  status: text("status").notNull().default("open"), // open | mitigated | resolved
  banner: text("banner"),
  globalDisableConnector: text("global_disable_connector"),
  globalDisableModel: text("global_disable_model"),
  pauseNewRuns: boolean("pause_new_runs").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
});

export const ownerSession = pgTable("owner_session", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  mfaVerified: boolean("mfa_verified").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const ownerMfaCredential = pgTable("owner_mfa_credential", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  credentialId: text("credential_id").notNull().unique(),
  publicKey: text("public_key").notNull(),
  counter: integer("counter").notNull().default(0),
  transports: jsonb("transports"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const ownerMfaChallenge = pgTable("owner_mfa_challenge", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  kind: text("kind").notNull(),
  challenge: text("challenge").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const releaseGate = pgTable("release_gate", {
  id: uuid("id").primaryKey().defaultRandom(),
  version: text("version").notNull(),
  channel: text("channel").notNull(),
  status: text("status").notNull().default("released"),
  rollout: integer("rollout").notNull().default(100),
  heldFor: jsonb("held_for").notNull().default("[]"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const contentReview = pgTable("content_review", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  submittedBy: text("submitted_by").notNull(),
  tenantId: uuid("tenant_id").references(() => tenant.id),
  flagReason: text("flag_reason").notNull(),
  status: text("status").notNull().default("pending"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
});