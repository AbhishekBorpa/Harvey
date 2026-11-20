export const AuditAction = {
  // Auth
  SESSION_CREATED: "auth.session_created",
  SESSION_ENDED: "auth.session_ended",

  // Workspaces
  WORKSPACE_CREATED: "workspace.created",

  // Matters
  MATTER_LISTED: "matter.listed",
  MATTER_VIEWED: "matter.viewed",
  MATTER_CREATED: "matter.created",
  MATTER_UPDATED: "matter.updated",
  MATTER_DELETED: "matter.deleted",

  // Documents
  DOCUMENT_UPLOADED: "document.uploaded",
  DOCUMENT_INGESTED: "document.ingested",
  DOCUMENT_DELETED: "document.deleted",
  DOCUMENT_VERSION_CREATED: "document.version_created",

  // Threads / messages
  THREAD_CREATED: "thread.created",
  MESSAGE_CREATED: "message.created",
  MESSAGE_STREAM_COMPLETED: "message.stream_completed",

  // Retrieval
  RETRIEVAL_QUERY: "retrieval.query",

  // Model
  MODEL_COMPLETION: "model.completion",
  MODEL_STREAM: "model.stream",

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
  WORKFLOW_RUN_STARTED: "workflow.run_started",
  AGENT_CREATED: "agent.created",
  AGENT_RUN_STARTED: "agent.run_started",
  REVIEW_TABLE_CREATED: "review_table.created",
  LIBRARY_ITEM_CREATED: "library_item.created",
  GUIDANCE_RULE_CREATED: "guidance_rule.created",

  // Admin
  USER_INVITED: "admin.user_invited",
  GROUP_CREATED: "admin.group_created",
  CONNECTOR_UPDATED: "admin.connector_updated",

  // Export
  EXPORT_INITIATED: "export.initiated",
  IDEMPOTENCY_REPLAY: "idempotency.replay",
} as const;

export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export { write, write as audit, type AuditEvent, type WriteOptions } from "./write";
