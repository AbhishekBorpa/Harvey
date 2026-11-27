export { workspace } from "./schema/workspace";
export { workspaceConfig } from "./schema/workspace-config";
export { user, group, groupMember, identitySession } from "./schema/identity";
export { matter, matterAcl, matterWall } from "./schema/matter";
export { clientMatter, clientMatterWall } from "./schema/client-matter";
export { retentionPolicy } from "./schema/retention";
export { translation } from "./schema/translation";
export { document, documentVersion, chunk } from "./schema/document";
export { thread, message } from "./schema/thread";
export { workflow, run, runStep, approval } from "./schema/run";
export { agent, agentTrigger } from "./schema/agent";
export { auditEvent } from "./schema/audit";
export { idempotencyRecord } from "./schema/idempotency";
export { workspaceConnector } from "./schema/workspace-connector";
export { reviewTable, guidanceRule, reviewTableChange, reviewTableExtraction, exportRecord } from "./schema/review-table";
export { libraryItem } from "./schema/library";
export {
  tenant,
  tenantDomain,
  plan,
  entitlement,
  tenantOverride,
  adminAudit,
  usageEvent,
  usageRollup,
  spendCap,
  model,
  routingRule,
  connector,
  connectorTenant,
  supportSession,
  featureFlag,
  incident,
  ownerSession,
  releaseGate,
  contentReview,
  ownerMfaCredential,
  ownerMfaChallenge,
} from "./schema/owner";
export { sharedSpace, sharedSpaceMember, sharedSpaceResource, sharedSpaceApproval, sharedSpaceTemplate } from "./schema/space";
export { userMemory } from "./schema/memory";
export { matterFact } from "./schema/facts";
export { horizonAlert, intakeRequest } from "./schema/horizon-intake";
import { createDbClient } from "./client";
export { createDbClient, withWorkspaceRls, type DbClient, type DbTransaction } from "./client";

const defaultDbUrl =
  process.env["DATABASE_URL"] ??
  "postgresql://harvey:harvey@localhost:5433/harvey";

export const db = createDbClient(defaultDbUrl);

