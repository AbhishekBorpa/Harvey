export const AuditAction = {
  // Auth
  SESSION_CREATED: "auth.session_created",
  SESSION_ENDED: "auth.session_ended",
  AUTH_SAML_LOGIN: "auth.saml_login",
  API_KEY_CREATED: "api_key.created",
  API_KEY_REVOKED: "api_key.revoked",
  COMMENT_CREATED: "comment.created",
  COMMENT_RESOLVED: "comment.resolved",
  COMMENT_DELETED: "comment.deleted",
  NOTIFICATION_CREATED: "notification.created",
  MCP_SERVER_DISCOVERED: "mcp.server_discovered",
  MCP_TOOL_CALLED: "mcp.tool_called",
  ADMIN_SAML_UPDATED: "admin.saml_updated",

  // Workspaces
  WORKSPACE_CREATED: "workspace.created",
  WORKSPACE_UPDATED: "workspace.updated",

  // Matters
  MATTER_LISTED: "matter.listed",
  MATTER_VIEWED: "matter.viewed",
  MATTER_CREATED: "matter.created",
  MATTER_UPDATED: "matter.updated",
  MATTER_DELETED: "matter.deleted",

  // Documents
  DOCUMENT_UPLOADED: "document.uploaded",
  DOCUMENT_DUPLICATE_DETECTED: "document.duplicate_detected",
  DOCUMENT_MALWARE_DETECTED: "document.malware_detected",
  DOCUMENT_INGESTED: "document.ingested",
  DOCUMENT_DELETED: "document.deleted",
  DOCUMENT_VERSION_CREATED: "document.version_created",
  DOCUMENT_OCR_COMPLETED: "document.ocr_completed",
  DOCUMENT_OCR_FAILED: "document.ocr_failed",
  DRAFT_CREATED: "draft.created",
  DRAFT_LISTED: "draft.listed",
  DRAFT_VIEWED: "draft.viewed",
  DRAFT_UPDATED: "draft.updated",
  DRAFT_DELETED: "draft.deleted",
  DRAFT_VERSIONS_VIEWED: "draft.versions_viewed",

  // Threads / messages
  THREAD_CREATED: "thread.created",
  THREAD_UPDATED: "thread.updated",
  THREAD_DELETED: "thread.deleted",
  MESSAGE_CREATED: "message.created",
  MESSAGE_STREAM_COMPLETED: "message.stream_completed",

  // Retrieval
  RETRIEVAL_QUERY: "retrieval.query",

  // Legal research
  LEGAL_RESEARCH_SEARCHED: "legal_research.searched",
  LEGAL_RESEARCH_CITE_CHECKED: "legal_research.cite_checked",
  LEGAL_RESEARCH_MEMORANDUM_GENERATED: "legal_research.memorandum_generated",
  LEGAL_SOURCE_UPDATED: "legal_research.source_updated",

  // Model
  MODEL_COMPLETION: "model.completion",
  MODEL_STREAM: "model.stream",
  AI_SPEND_WARNING: "ai.spend_warning",
  AI_SPEND_CAP_BLOCKED: "ai.spend_cap_blocked",
  AI_CLAIM_VERIFICATION_FLAGGED: "ai.claim_verification_flagged",
  PROMPT_CREATED: "prompt.created",
  PROMPT_ACTIVATED: "prompt.activated",
  PROMPT_ROLLED_BACK: "prompt.rolled_back",
  BILLING_CHECKOUT_CREATED: "billing.checkout_created",
  BILLING_SUBSCRIPTION_UPDATED: "billing.subscription_updated",
  BILLING_WEBHOOK_RECEIVED: "billing.webhook_received",
  BILLING_ENTITLEMENT_BLOCKED: "billing.entitlement_blocked",

  // Tools
  TOOL_CALL: "tool.call",
  TOOL_APPROVED: "tool.approved",
  TOOL_REJECTED: "tool.rejected",

  // Jobs / runs
  JOB_ENQUEUED: "job.enqueued",
  JOB_COMPLETED: "job.completed",
  JOB_FAILED: "job.failed",

  // Work product
  WORKFLOW_CREATED: "workflow.created",
  WORKFLOW_UPDATED: "workflow.updated",
  WORKFLOW_DELETED: "workflow.deleted",
  WORKFLOW_CANCELLED: "workflow.cancelled",
  WORKFLOW_RUN_STARTED: "workflow.run_started",
  AGENT_CREATED: "agent.created",
  AGENT_UPDATED: "agent.updated",
  AGENT_DELETED: "agent.deleted",
  AGENT_TRIGGER_UPDATED: "agent_trigger.updated",
  AGENT_TRIGGER_DELETED: "agent_trigger.deleted",
  AGENT_RUN_STARTED: "agent.run_started",
  AGENT_DELEGATED: "agent.delegated",
  AGENT_HANDOFF_COMPLETED: "agent.handoff_completed",
  AGENT_HANDOFF_FAILED: "agent.handoff_failed",
  REVIEW_TABLE_CREATED: "review_table.created",
  REVIEW_TABLE_UPDATED: "review_table.updated",
  REVIEW_TABLE_DELETED: "review_table.deleted",
  REVIEW_TABLE_EXTRACTION_STARTED: "review_table.extraction_started",
  REVIEW_TABLE_EXTRACTION_COMPLETED: "review_table.extraction_completed",
  REVIEW_TABLE_EXTRACTION_FAILED: "review_table.extraction_failed",
  LIBRARY_ITEM_CREATED: "library_item.created",
  LIBRARY_ITEM_UPDATED: "library_item.updated",
  LIBRARY_ITEM_DELETED: "library_item.deleted",
  GUIDANCE_RULE_CREATED: "guidance_rule.created",
  GUIDANCE_RULE_UPDATED: "guidance_rule.updated",
  GUIDANCE_RULE_DELETED: "guidance_rule.deleted",

  // Admin
  USER_INVITED: "admin.user_invited",
  USER_UPDATED: "admin.user_updated",
  USER_DELETED: "admin.user_deleted",
  GROUP_CREATED: "admin.group_created",
  GROUP_UPDATED: "admin.group_updated",
  GROUP_DELETED: "admin.group_deleted",
  GROUP_MEMBER_ADDED: "admin.group_member_added",
  GROUP_MEMBER_REMOVED: "admin.group_member_removed",
  // Connectors / DMS
  CONNECTOR_UPDATED: "admin.connector_updated",
  DMS_PULLED: "dms.pulled",
  DMS_PUSH_REQUESTED: "dms.push_requested",
  DMS_PUSHED: "dms.pushed",
  DMS_WEBHOOK_RECEIVED: "dms.webhook_received",
  DMS_ACL_SYNCED: "dms.acl_synced",
  DMS_CONFLICT_DETECTED: "dms.conflict_detected",
  DMS_CONFLICT_RESOLVED: "dms.conflict_resolved",
  OAUTH_CONNECTED: "oauth.connected",
  OAUTH_REFRESHED: "oauth.refreshed",
  OAUTH_REVOKED: "oauth.revoked",
  OAUTH_TOKEN_FAILED: "oauth.token_failed",

  // Export
  EXPORT_INITIATED: "export.initiated",
  IDEMPOTENCY_REPLAY: "idempotency.replay",
  SPACE_CREATED: "space.created",
  SPACE_VIEWED: "space.viewed",
  SPACE_UPDATED: "space.updated",
  SPACE_DELETED: "space.deleted",
  SPACE_MEMBER_INVITED: "space.member_invited",
  SPACE_RESOURCE_SHARED: "space.resource_shared",
  SPACE_RESOURCE_REVOKED: "space.resource_revoked",
} as const;

export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export { write, write as audit, type AuditEvent, type WriteOptions } from "./write";
