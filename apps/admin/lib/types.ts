export type TenantStatus = "active" | "trial" | "suspended" | "archived";
export type PlanName = "Trial" | "Team" | "Firm" | "Enterprise";
export type OwnerAction =
  | "tenant.provisioned"
  | "tenant.suspended"
  | "tenant.archived"
  | "tenant.deleted"
  | "entitlement.override_added"
  | "model.kill_switch"
  | "connector.enabled"
  | "support.session_approved"
  | "flag.created";

export interface TenantOverride {
  id: string;
  key: string;
  value: string;
  reason: string;
  expiresAt: string;
  createdBy: string;
}

export interface TenantDomain {
  domain: string;
  verifiedAt: string | null;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  plan: PlanName;
  region: string;
  status: TenantStatus;
  seatsUsed: number;
  seatsLimit: number;
  documents: number;
  runs30d: number;
  createdAt: string;
  lastAdminAction: string;
  idp: string;
  scimEnabled: boolean;
  domains: TenantDomain[];
  dataStores: { name: string; region: string }[];
  connectors: { name: string; enabledAt: string; enabledBy: string }[];
  spendCapUsd: number;
  spend30dUsd: number;
  overrides: TenantOverride[];
}

export interface AdminAuditEvent {
  id: string;
  actor: string;
  action: OwnerAction;
  targetType: string;
  target: string;
  reason: string;
  traceId: string;
  createdAt: string;
  tenantId?: string;
}

export interface EntitlementRow {
  key: string;
  label: string;
  values: Record<PlanName, string>;
}

export interface LimitRow {
  key: string;
  label: string;
  values: Record<PlanName, string>;
}

export type ModelStatus = "ga" | "preview" | "deprecated";

export interface ModelRow {
  id: string;
  provider: string;
  name: string;
  context: string;
  costIn: number;
  costOut: number;
  status: ModelStatus;
  latencyClass: string;
  enabled: boolean;
}

export interface RoutingRule {
  id: string;
  task: "reason" | "extract" | "draft" | "summarise" | "verify";
  chain: string[];
  updatedBy: string;
  updatedAt: string;
}

export interface SpendRow {
  tenantId: string;
  tenantName: string;
  plan: PlanName;
  spent: number;
  cap: number;
  forecast: number;
  anomaly: boolean;
}

export type ConnectorKind = "API" | "MCP";
export type ConnectorStatus = "certified" | "preview" | "disabled";

export interface Connector {
  id: string;
  name: string;
  kind: ConnectorKind;
  scopes: string[];
  status: ConnectorStatus;
  partnerRef: string;
  docsUrl: string;
  authFailureRate: number;
  lastSync: string;
  enabledTenants: number;
  errorSamples: { id: string; tenant: string; code: string; at: string }[];
  certification: { label: string; done: boolean }[];
}

export interface FailedRun {
  id: string;
  tenant: string;
  kind: string;
  name: string;
  failedAt: string;
  error: string;
  retriable: boolean;
}

export interface SupportSession {
  id: string;
  tenant: string;
  requestedBy: string;
  approvedBy: string | null;
  scope: "read" | "full";
  reason: string;
  durationHours: number;
  expiresAt: string;
  status: "pending" | "active" | "expired" | "denied";
}

export interface FeatureFlag {
  id: string;
  key: string;
  scope: "global" | "plan" | "tenant";
  scopeRef: string;
  enabled: boolean;
  rollout: number;
  owner: string;
  expiresAt: string;
  description: string;
}

export type LibraryKind = "workflow" | "prompt" | "playbook" | "template";
export type LibraryStatus = "draft" | "published" | "deprecated";

export interface LibraryVersion {
  version: string;
  at: string;
  note: string;
}

export interface LibraryItem {
  id: string;
  name: string;
  kind: LibraryKind;
  status: LibraryStatus;
  version: string;
  publishedScope: "all" | "plan" | "tenant";
  publishedRef: string;
  updatedBy: string;
  updatedAt: string;
  description: string;
  versions: LibraryVersion[];
}

export interface ReleaseRow {
  id: string;
  version: string;
  channel: string;
  status: "released" | "gated";
  rollout: number;
  heldFor: { type: "tenant" | "region"; ref: string }[];
  updatedAt: string;
  notes: string;
}

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface ReviewItem {
  id: string;
  name: string;
  kind: LibraryKind;
  submittedBy: string;
  tenant: string;
  flagReason: string;
  status: ReviewStatus;
  submittedAt: string;
}
