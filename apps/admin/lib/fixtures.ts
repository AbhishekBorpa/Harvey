import type {
  AdminAuditEvent,
  Connector,
  EntitlementRow,
  FailedRun,
  FeatureFlag,
  LimitRow,
  LibraryItem,
  ModelRow,
  PlanName,
  ReleaseRow,
  ReviewItem,
  RoutingRule,
  SpendRow,
  SupportSession,
  Tenant,
} from "./types";

export const plans: PlanName[] = ["Trial", "Team", "Firm", "Enterprise"];

export const planPrice: Record<PlanName, number> = {
  Trial: 0,
  Team: 600,
  Firm: 1800,
  Enterprise: 4800,
};

export const tenants: Tenant[] = [
  {
    id: "tn_01",
    name: "Whitford Lane LLP",
    slug: "whitford-lane",
    plan: "Enterprise",
    region: "eu-west-1",
    status: "active",
    seatsUsed: 284,
    seatsLimit: 400,
    documents: 18420,
    runs30d: 9124,
    createdAt: "2025-04-12",
    lastAdminAction: "Entitlement override added · 2 days ago",
    idp: "Okta SAML",
    scimEnabled: true,
    domains: [
      { domain: "whitfordlane.com", verifiedAt: "2025-04-12" },
      { domain: "wl-llp.co.uk", verifiedAt: "2025-06-03" },
    ],
    dataStores: [
      { name: "Primary vector index", region: "eu-west-1" },
      { name: "Document store", region: "eu-west-1" },
    ],
    connectors: [
      { name: "iManage", enabledAt: "2025-05-02", enabledBy: "ops@harvey" },
      { name: "SharePoint", enabledAt: "2025-09-18", enabledBy: "ops@harvey" },
    ],
    spendCapUsd: 5000,
    spend30dUsd: 2800,
    overrides: [
      {
        id: "ov_01",
        key: "models.gpt-class",
        value: "enabled",
        reason: "Contracted provider for M&A practice",
        expiresAt: "2027-01-31",
        createdBy: "ops@harvey",
      },
    ],
  },
  {
    id: "tn_02",
    name: "Casablanca Agreements",
    slug: "casablanca-agreements",
    plan: "Firm",
    region: "us-east-1",
    status: "active",
    seatsUsed: 96,
    seatsLimit: 150,
    documents: 6420,
    runs30d: 2380,
    createdAt: "2025-08-30",
    lastAdminAction: "Connector enabled · 5 days ago",
    idp: "Entra ID OIDC",
    scimEnabled: true,
    domains: [{ domain: "casablanca-agreements.com", verifiedAt: "2025-08-30" }],
    dataStores: [
      { name: "Primary vector index", region: "us-east-1" },
      { name: "Document store", region: "us-east-1" },
    ],
    connectors: [{ name: "NetDocuments", enabledAt: "2025-11-14", enabledBy: "ops@harvey" }],
    spendCapUsd: 1500,
    spend30dUsd: 820,
    overrides: [],
  },
  {
    id: "tn_03",
    name: "Marlowe & Finch",
    slug: "marlowe-finch",
    plan: "Team",
    region: "eu-west-2",
    status: "trial",
    seatsUsed: 18,
    seatsLimit: 25,
    documents: 410,
    runs30d: 186,
    createdAt: "2026-10-02",
    lastAdminAction: "Tenant provisioned · 6 weeks ago",
    idp: "Google Workspace SAML",
    scimEnabled: false,
    domains: [{ domain: "marlowefinch.com", verifiedAt: null }],
    dataStores: [{ name: "Primary vector index", region: "eu-west-2" }],
    connectors: [],
    spendCapUsd: 300,
    spend30dUsd: 90,
    overrides: [],
  },
  {
    id: "tn_04",
    name: "Northgate Capital",
    slug: "northgate-capital",
    plan: "Enterprise",
    region: "us-west-2",
    status: "active",
    seatsUsed: 412,
    seatsLimit: 500,
    documents: 22980,
    runs30d: 14320,
    createdAt: "2025-02-19",
    lastAdminAction: "Spend cap raised · 11 days ago",
    idp: "Okta SAML",
    scimEnabled: true,
    domains: [{ domain: "northgatecap.com", verifiedAt: "2025-02-19" }],
    dataStores: [
      { name: "Primary vector index", region: "us-west-2" },
      { name: "Document store", region: "us-west-2" },
    ],
    connectors: [
      { name: "iManage", enabledAt: "2025-03-01", enabledBy: "ops@harvey" },
      { name: "Slack", enabledAt: "2025-07-22", enabledBy: "ops@harvey" },
    ],
    spendCapUsd: 5200,
    spend30dUsd: 4900,
    overrides: [
      {
        id: "ov_02",
        key: "data_residency.us-west-2",
        value: "enabled",
        reason: "Regulated fund data stays in region",
        expiresAt: "2027-06-30",
        createdBy: "security@harvey",
      },
    ],
  },
  {
    id: "tn_05",
    name: "Alderney Health",
    slug: "alderney-health",
    plan: "Firm",
    region: "eu-central-1",
    status: "suspended",
    seatsUsed: 74,
    seatsLimit: 100,
    documents: 3180,
    runs30d: 0,
    createdAt: "2025-11-07",
    lastAdminAction: "Tenant suspended · 3 days ago",
    idp: "Entra ID OIDC",
    scimEnabled: true,
    domains: [{ domain: "alderneyhealth.eu", verifiedAt: "2025-11-07" }],
    dataStores: [{ name: "Primary vector index", region: "eu-central-1" }],
    connectors: [],
    spendCapUsd: 1500,
    spend30dUsd: 0,
    overrides: [],
  },
  {
    id: "tn_06",
    name: "Peregrine Tax",
    slug: "peregrine-tax",
    plan: "Team",
    region: "us-east-1",
    status: "active",
    seatsUsed: 41,
    seatsLimit: 60,
    documents: 1740,
    runs30d: 680,
    createdAt: "2026-02-14",
    lastAdminAction: "Plan changed to Team · 1 month ago",
    idp: "Okta SAML",
    scimEnabled: false,
    domains: [{ domain: "peregrinetax.com", verifiedAt: "2026-02-14" }],
    dataStores: [{ name: "Primary vector index", region: "us-east-1" }],
    connectors: [{ name: "SharePoint", enabledAt: "2026-03-02", enabledBy: "ops@harvey" }],
    spendCapUsd: 600,
    spend30dUsd: 240,
    overrides: [],
  },
  {
    id: "tn_07",
    name: "Bramble IP",
    slug: "bramble-ip",
    plan: "Trial",
    region: "ap-southeast-1",
    status: "active",
    seatsUsed: 8,
    seatsLimit: 10,
    documents: 96,
    runs30d: 42,
    createdAt: "2026-11-01",
    lastAdminAction: "Tenant provisioned · 18 days ago",
    idp: "Google Workspace SAML",
    scimEnabled: false,
    domains: [{ domain: "brambleip.io", verifiedAt: "2026-11-01" }],
    dataStores: [{ name: "Primary vector index", region: "ap-southeast-1" }],
    connectors: [],
    spendCapUsd: 200,
    spend30dUsd: 30,
    overrides: [],
  },
  {
    id: "tn_08",
    name: "Solstice Legal Ops",
    slug: "solstice-legal-ops",
    plan: "Firm",
    region: "eu-west-1",
    status: "archived",
    seatsUsed: 0,
    seatsLimit: 120,
    documents: 0,
    runs30d: 0,
    createdAt: "2024-09-21",
    lastAdminAction: "Tenant archived · 2 months ago",
    idp: "Entra ID OIDC",
    scimEnabled: false,
    domains: [{ domain: "solsticelegalops.com", verifiedAt: "2024-09-21" }],
    dataStores: [],
    connectors: [],
    spendCapUsd: 0,
    spend30dUsd: 0,
    overrides: [],
  },
];

export const adminAudit: AdminAuditEvent[] = [
  {
    id: "au_01",
    actor: "m.turner@harvey",
    action: "tenant.suspended",
    targetType: "tenant",
    target: "Alderney Health",
    reason: "Security review requested by customer",
    traceId: "tr_8f21c0",
    createdAt: "2026-11-16T09:12:00Z",
    tenantId: "tn_05",
  },
  {
    id: "au_02",
    actor: "ops@harvey",
    action: "connector.enabled",
    targetType: "connector",
    target: "NetDocuments · Casablanca Agreements",
    reason: "Phase 2 rollout approved",
    traceId: "tr_7ac419",
    createdAt: "2026-11-14T14:37:00Z",
    tenantId: "tn_02",
  },
  {
    id: "au_03",
    actor: "security@harvey",
    action: "entitlement.override_added",
    targetType: "tenant",
    target: "Whitford Lane LLP",
    reason: "Contracted provider for M&A practice",
    traceId: "tr_6d02bb",
    createdAt: "2026-11-17T11:05:00Z",
    tenantId: "tn_01",
  },
  {
    id: "au_04",
    actor: "m.turner@harvey",
    action: "support.session_approved",
    targetType: "support_session",
    target: "Northgate Capital",
    reason: "Ingestion failure investigation",
    traceId: "tr_5e91aa",
    createdAt: "2026-11-15T16:20:00Z",
    tenantId: "tn_04",
  },
  {
    id: "au_05",
    actor: "ops@harvey",
    action: "tenant.provisioned",
    targetType: "tenant",
    target: "Bramble IP",
    reason: "New trial onboarding",
    traceId: "tr_4c77de",
    createdAt: "2026-11-01T10:00:00Z",
    tenantId: "tn_07",
  },
  {
    id: "au_06",
    actor: "security@harvey",
    action: "model.kill_switch",
    targetType: "model",
    target: "claude-class · global",
    reason: "Elevated error rate incident INC-204",
    traceId: "tr_3b18f2",
    createdAt: "2026-10-28T08:44:00Z",
  },
  {
    id: "au_07",
    actor: "ops@harvey",
    action: "flag.created",
    targetType: "feature_flag",
    target: "review_tables_v2",
    reason: "Staged rollout to Firm plan",
    traceId: "tr_2fa601",
    createdAt: "2026-10-22T13:15:00Z",
  },
  {
    id: "au_08",
    actor: "m.turner@harvey",
    action: "tenant.archived",
    targetType: "tenant",
    target: "Solstice Legal Ops",
    reason: "Customer did not renew",
    traceId: "tr_1e5d90",
    createdAt: "2026-09-30T12:00:00Z",
    tenantId: "tn_08",
  },
];

export const entitlementRows: EntitlementRow[] = [
  { key: "assistant", label: "Assistant", values: { Trial: "Yes", Team: "Yes", Firm: "Yes", Enterprise: "Yes" } },
  { key: "vault", label: "Document vault", values: { Trial: "Yes", Team: "Yes", Firm: "Yes", Enterprise: "Yes" } },
  { key: "workflows", label: "Workflows", values: { Trial: "No", Team: "Yes", Firm: "Yes", Enterprise: "Yes" } },
  { key: "agents", label: "Agents", values: { Trial: "No", Team: "No", Firm: "Yes", Enterprise: "Yes" } },
  { key: "review_tables", label: "Review tables", values: { Trial: "No", Team: "Yes", Firm: "Yes", Enterprise: "Yes" } },
  { key: "drafting", label: "Drafting", values: { Trial: "No", Team: "No", Firm: "Yes", Enterprise: "Yes" } },
  { key: "connectors.imanage", label: "iManage connector", values: { Trial: "No", Team: "No", Firm: "Yes", Enterprise: "Yes" } },
  { key: "models.gpt-class", label: "GPT-class models", values: { Trial: "No", Team: "Yes", Firm: "Yes", Enterprise: "Yes" } },
  { key: "api_access", label: "API access", values: { Trial: "No", Team: "No", Firm: "No", Enterprise: "Yes" } },
  { key: "byo_mcp", label: "Bring your own MCP", values: { Trial: "No", Team: "No", Firm: "No", Enterprise: "Yes" } },
  { key: "data_residency.eu-west-1", label: "EU residency", values: { Trial: "No", Team: "No", Firm: "Yes", Enterprise: "Yes" } },
];

export const limitRows: LimitRow[] = [
  { key: "seats", label: "Seats", values: { Trial: "10", Team: "60", Firm: "150", Enterprise: "500" } },
  { key: "documents", label: "Documents", values: { Trial: "500", Team: "5,000", Firm: "25,000", Enterprise: "Unlimited" } },
  { key: "storage_gb", label: "Storage (GB)", values: { Trial: "10", Team: "100", Firm: "500", Enterprise: "Unlimited" } },
  { key: "monthly_model_spend", label: "Monthly model spend (USD)", values: { Trial: "1,000", Team: "6,000", Firm: "18,000", Enterprise: "Custom" } },
  { key: "runs_per_month", label: "Runs / month", values: { Trial: "500", Team: "5,000", Firm: "25,000", Enterprise: "Unlimited" } },
  { key: "concurrent_runs", label: "Concurrent runs", values: { Trial: "1", Team: "4", Firm: "12", Enterprise: "40" } },
];

export function getTenant(id: string): Tenant | undefined {
  return tenants.find((tenant) => tenant.id === id);
}

export interface MonthlyFinancial {
  month: string;
  mrr: number;
  cost: number;
}

export const monthlyFinancials: MonthlyFinancial[] = [
  { month: "Jun", mrr: 11800, cost: 5900 },
  { month: "Jul", mrr: 12600, cost: 6400 },
  { month: "Aug", mrr: 13400, cost: 7200 },
  { month: "Sep", mrr: 14200, cost: 7800 },
  { month: "Oct", mrr: 15200, cost: 8300 },
  { month: "Nov", mrr: 16200, cost: 8880 },
];

export const models: ModelRow[] = [
  { id: "mdl_01", provider: "Anthropic", name: "claude-class", context: "200k", costIn: 3.0, costOut: 15.0, status: "ga", latencyClass: "standard", enabled: true },
  { id: "mdl_02", provider: "Anthropic", name: "claude-fast", context: "200k", costIn: 1.5, costOut: 7.5, status: "ga", latencyClass: "fast", enabled: true },
  { id: "mdl_03", provider: "OpenAI", name: "gpt-class", context: "128k", costIn: 2.5, costOut: 10.0, status: "ga", latencyClass: "standard", enabled: true },
  { id: "mdl_04", provider: "OpenAI", name: "gpt-preview", context: "256k", costIn: 4.0, costOut: 18.0, status: "preview", latencyClass: "standard", enabled: true },
  { id: "mdl_05", provider: "Google", name: "gemini-class", context: "1M", costIn: 1.25, costOut: 5.0, status: "ga", latencyClass: "fast", enabled: true },
  { id: "mdl_06", provider: "Anthropic", name: "claude-legacy", context: "100k", costIn: 8.0, costOut: 24.0, status: "deprecated", latencyClass: "slow", enabled: false },
];

export const routingRules: RoutingRule[] = [
  { id: "rt_01", task: "reason", chain: ["claude-class", "gpt-class", "gemini-class"], updatedBy: "security@harvey", updatedAt: "2026-10-28" },
  { id: "rt_02", task: "extract", chain: ["claude-fast", "gemini-class"], updatedBy: "ops@harvey", updatedAt: "2026-09-14" },
  { id: "rt_03", task: "draft", chain: ["claude-class", "gpt-class"], updatedBy: "ops@harvey", updatedAt: "2026-10-02" },
  { id: "rt_04", task: "summarise", chain: ["claude-fast", "gemini-class", "gpt-class"], updatedBy: "ops@harvey", updatedAt: "2026-08-21" },
  { id: "rt_05", task: "verify", chain: ["gpt-class", "claude-class"], updatedBy: "security@harvey", updatedAt: "2026-10-28" },
];

export const spend: SpendRow[] = tenants
  .filter((tenant) => tenant.status !== "archived")
  .map((tenant) => ({
    tenantId: tenant.id,
    tenantName: tenant.name,
    plan: tenant.plan,
    spent: tenant.spend30dUsd,
    cap: tenant.spendCapUsd,
    forecast: Math.round(tenant.spend30dUsd * 1.18),
    anomaly: tenant.id === "tn_04",
  }));

export const connectors: Connector[] = [
  {
    id: "cn_01", name: "iManage", kind: "API", status: "certified", partnerRef: "imanage-prod-01",
    scopes: ["documents.read", "matters.read", "profile.read"], docsUrl: "https://example.com/docs/imanage",
    authFailureRate: 0.4, lastSync: "2026-11-19T07:30:00Z", enabledTenants: 2,
    errorSamples: [
      { id: "err_01", tenant: "Whitford Lane LLP", code: "AUTH_401", at: "2026-11-18T04:12:00Z" },
      { id: "err_02", tenant: "Northgate Capital", code: "RATE_LIMIT", at: "2026-11-17T22:08:00Z" },
    ],
    certification: [
      { label: "Scope review", done: true }, { label: "Rate limits documented", done: true },
      { label: "Failure behaviour agreed", done: true }, { label: "Data-retention terms signed", done: true },
    ],
  },
  {
    id: "cn_02", name: "NetDocuments", kind: "API", status: "certified", partnerRef: "netdoc-prod-02",
    scopes: ["repositories.read", "documents.read"], docsUrl: "https://example.com/docs/netdocuments",
    authFailureRate: 1.1, lastSync: "2026-11-19T06:15:00Z", enabledTenants: 1,
    errorSamples: [{ id: "err_03", tenant: "Casablanca Agreements", code: "TOKEN_EXPIRED", at: "2026-11-16T11:40:00Z" }],
    certification: [
      { label: "Scope review", done: true }, { label: "Rate limits documented", done: true },
      { label: "Failure behaviour agreed", done: true }, { label: "Data-retention terms signed", done: false },
    ],
  },
  {
    id: "cn_03", name: "SharePoint", kind: "API", status: "certified", partnerRef: "spo-prod-03",
    scopes: ["Sites.Read.All", "Files.Read.All"], docsUrl: "https://example.com/docs/sharepoint",
    authFailureRate: 0.2, lastSync: "2026-11-19T08:00:00Z", enabledTenants: 2,
    errorSamples: [],
    certification: [
      { label: "Scope review", done: true }, { label: "Rate limits documented", done: true },
      { label: "Failure behaviour agreed", done: true }, { label: "Data-retention terms signed", done: true },
    ],
  },
  {
    id: "cn_04", name: "Slack", kind: "API", status: "preview", partnerRef: "slack-preview",
    scopes: ["channels:read", "messages:read"], docsUrl: "https://example.com/docs/slack",
    authFailureRate: 3.8, lastSync: "2026-11-18T19:20:00Z", enabledTenants: 1,
    errorSamples: [{ id: "err_04", tenant: "Northgate Capital", code: "SCOPE_MISSING", at: "2026-11-18T19:20:00Z" }],
    certification: [
      { label: "Scope review", done: true }, { label: "Rate limits documented", done: false },
      { label: "Failure behaviour agreed", done: false }, { label: "Data-retention terms signed", done: false },
    ],
  },
  {
    id: "cn_05", name: "Customer MCP bridge", kind: "MCP", status: "preview", partnerRef: "mcp-bridge",
    scopes: ["tools.list", "tools.invoke"], docsUrl: "https://example.com/docs/mcp",
    authFailureRate: 0.0, lastSync: "—", enabledTenants: 0,
    errorSamples: [],
    certification: [
      { label: "Scope review", done: true }, { label: "Rate limits documented", done: false },
      { label: "Failure behaviour agreed", done: false }, { label: "Data-retention terms signed", done: false },
    ],
  },
  {
    id: "cn_06", name: "Legacy DMS adapter", kind: "API", status: "disabled", partnerRef: "legacy-dms",
    scopes: ["documents.read"], docsUrl: "https://example.com/docs/legacy",
    authFailureRate: 0.0, lastSync: "2026-08-02T10:00:00Z", enabledTenants: 0,
    errorSamples: [],
    certification: [
      { label: "Scope review", done: false }, { label: "Rate limits documented", done: false },
      { label: "Failure behaviour agreed", done: false }, { label: "Data-retention terms signed", done: false },
    ],
  },
];

export function getConnector(id: string): Connector | undefined {
  return connectors.find((connector) => connector.id === id);
}

export const failedRuns: FailedRun[] = [
  { id: "run_01", tenant: "Whitford Lane LLP", kind: "ingestion", name: "Statements_AW_Redlines_v4.docx", failedAt: "2026-11-19T08:42:00Z", error: "EXTRACT_TIMEOUT", retriable: true },
  { id: "run_02", tenant: "Northgate Capital", kind: "workflow", name: "Post-closing timeline", failedAt: "2026-11-19T07:18:00Z", error: "MODEL_ERROR_503", retriable: true },
  { id: "run_03", tenant: "Casablanca Agreements", kind: "ingestion", name: "NetDocuments sync", failedAt: "2026-11-18T22:05:00Z", error: "AUTH_401", retriable: false },
  { id: "run_04", tenant: "Peregrine Tax", kind: "agent", name: "Clause review agent", failedAt: "2026-11-18T16:30:00Z", error: "RATE_LIMIT", retriable: true },
  { id: "run_05", tenant: "Bramble IP", kind: "workflow", name: "Draft client alert", failedAt: "2026-11-17T11:12:00Z", error: "INPUT_TOO_LARGE", retriable: false },
];

export const supportSessions: SupportSession[] = [
  { id: "SS-2048", tenant: "Northgate Capital", requestedBy: "ops@harvey", approvedBy: "admin@northgatecap.com", scope: "read", reason: "Ingestion failure investigation", durationHours: 4, expiresAt: "2026-11-19T15:30:00Z", status: "active" },
  { id: "SS-2047", tenant: "Whitford Lane LLP", requestedBy: "m.turner@harvey", approvedBy: null, scope: "read", reason: "SCIM sync diagnostics", durationHours: 2, expiresAt: "2026-11-20T09:00:00Z", status: "pending" },
  { id: "SS-2046", tenant: "Alderney Health", requestedBy: "security@harvey", approvedBy: "it@alderneyhealth.eu", scope: "read", reason: "Security review follow-up", durationHours: 1, expiresAt: "2026-11-16T12:00:00Z", status: "expired" },
  { id: "SS-2045", tenant: "Peregrine Tax", requestedBy: "ops@harvey", approvedBy: null, scope: "full", reason: "Workflow debugging", durationHours: 4, expiresAt: "2026-11-12T10:00:00Z", status: "denied" },
];

export const libraryItems: LibraryItem[] = [
  {
    id: "li_01", name: "Client alert drafting", kind: "workflow", status: "published", version: "3.2.0",
    publishedScope: "plan", publishedRef: "Firm", updatedBy: "ops@harvey", updatedAt: "2026-10-12",
    description: "Draft a client alert from a matter summary and governing law.",
    versions: [
      { version: "3.2.0", at: "2026-10-12", note: "Added citation check step" },
      { version: "3.1.0", at: "2026-09-02", note: "Shorter default tone" },
      { version: "3.0.0", at: "2026-07-18", note: "Initial publishing" },
    ],
  },
  {
    id: "li_02", name: "Chronology extraction", kind: "workflow", status: "published", version: "2.0.1",
    publishedScope: "all", publishedRef: "all tenants", updatedBy: "m.turner@harvey", updatedAt: "2026-11-04",
    description: "Extract a dated chronology of key events across a document set.",
    versions: [
      { version: "2.0.1", at: "2026-11-04", note: "Fixed duplicate event merge" },
      { version: "2.0.0", at: "2026-10-01", note: "Page anchors in output" },
    ],
  },
  {
    id: "li_03", name: "Termination clause review", kind: "prompt", status: "published", version: "1.4.0",
    publishedScope: "tenant", publishedRef: "Whitford Lane LLP", updatedBy: "security@harvey", updatedAt: "2026-09-28",
    description: "Prompt template for reviewing termination provisions against firm guidance.",
    versions: [{ version: "1.4.0", at: "2026-09-28", note: "Added page-citation requirement" }],
  },
  {
    id: "li_04", name: "Redline summary playbook", kind: "playbook", status: "draft", version: "0.9.0",
    publishedScope: "all", publishedRef: "not published", updatedBy: "ops@harvey", updatedAt: "2026-11-10",
    description: "How to summarise redline changes into a partner-ready memo.",
    versions: [{ version: "0.9.0", at: "2026-11-10", note: "Working draft" }],
  },
  {
    id: "li_05", name: "NDA checklist", kind: "template", status: "deprecated", version: "1.0.0",
    publishedScope: "plan", publishedRef: "Team", updatedBy: "m.turner@harvey", updatedAt: "2026-06-15",
    description: "Superseded by the review tables package.",
    versions: [{ version: "1.0.0", at: "2026-06-15", note: "Retired" }],
  },
];

export const releases: ReleaseRow[] = [
  { id: "rel_01", version: "v2.14.0", channel: "General", status: "released", rollout: 100, heldFor: [], updatedAt: "2026-11-14", notes: "Review table renderer and citation fixes" },
  { id: "rel_02", version: "v2.15.0-rc.1", channel: "Release candidate", status: "gated", rollout: 5, heldFor: [{ type: "region", ref: "ap-southeast-1" }, { type: "tenant", ref: "Bramble IP" }], updatedAt: "2026-11-18", notes: "Held for APAC and Bramble while a retrieval regression is investigated" },
  { id: "rel_03", version: "v2.15.0", channel: "General", status: "gated", rollout: 10, heldFor: [{ type: "region", ref: "eu-central-1" }], updatedAt: "2026-11-19", notes: "Held for Alderney Health suspension review" },
  { id: "rel_04", version: "v2.16.0-beta.1", channel: "Beta", status: "gated", rollout: 0, heldFor: [{ type: "tenant", ref: "Northgate Capital" }], updatedAt: "2026-11-17", notes: "Beta limited to Northgate until ingest failure fixed" },
];

export const reviewQueue: ReviewItem[] = [
  { id: "rv_01", name: "Key terms extraction", kind: "workflow", submittedBy: "j.lawson@whitfordlane.com", tenant: "Whitford Lane LLP", flagReason: "New shared workflow", status: "pending", submittedAt: "2026-11-18T10:20:00Z" },
  { id: "rv_02", name: "Pricing schedule review", kind: "template", submittedBy: "a.khan@casablanca-agreements.com", tenant: "Casablanca Agreements", flagReason: "Contains firm branding", status: "pending", submittedAt: "2026-11-17T16:45:00Z" },
  { id: "rv_03", name: "Side letter summary", kind: "prompt", submittedBy: "r.singh@northgatecap.com", tenant: "Northgate Capital", flagReason: "Mentions another client", status: "pending", submittedAt: "2026-11-15T09:10:00Z" },
  { id: "rv_04", name: "Deal timeline generator", kind: "workflow", submittedBy: "ops@harvey", tenant: "Platform operations", flagReason: "Team submission", status: "approved", submittedAt: "2026-11-06T14:00:00Z" },
  { id: "rv_05", name: "Legacy DMS import", kind: "template", submittedBy: "m.finch@marlowefinch.com", tenant: "Marlowe & Finch", flagReason: "References retired connector", status: "rejected", submittedAt: "2026-10-29T11:30:00Z" },
];

export const featureFlags: FeatureFlag[] = [
  { id: "fl_01", key: "review_tables_v2", scope: "plan", scopeRef: "Firm", enabled: true, rollout: 50, owner: "ops@harvey", expiresAt: "2027-01-31", description: "New review table renderer" },
  { id: "fl_02", key: "agents_v2", scope: "plan", scopeRef: "Enterprise", enabled: true, rollout: 100, owner: "ops@harvey", expiresAt: "2027-03-31", description: "Second-generation agent runner" },
  { id: "fl_03", key: "byo_mcp", scope: "tenant", scopeRef: "Whitford Lane LLP", enabled: true, rollout: 100, owner: "security@harvey", expiresAt: "2026-12-31", description: "Customer-provided MCP servers" },
  { id: "fl_04", key: "streaming_sources", scope: "global", scopeRef: "all", enabled: true, rollout: 25, owner: "ops@harvey", expiresAt: "2026-12-15", description: "Sources appear as citations resolve" },
  { id: "fl_05", key: "draft_split_view", scope: "global", scopeRef: "all", enabled: false, rollout: 0, owner: "ops@harvey", expiresAt: "2027-02-28", description: "Side-by-side draft editing" },
  { id: "fl_06", key: "legacy_extractor", scope: "tenant", scopeRef: "Peregrine Tax", enabled: true, rollout: 100, owner: "m.turner@harvey", expiresAt: "2026-11-30", description: "Temporary extractor fallback" },
];
