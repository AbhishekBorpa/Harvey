export const QUEUE_NAMES = {
  ingestDocument: "ingest-document",
  embedChunks: "embed-chunks",
  runWorkflow: "run-workflow",
  runAgent: "run-agent",
  triggerScheduler: "trigger-scheduler",
  executeTool: "execute-tool",
  exportTable: "export-table",
  extractReviewTable: "extract-review-table",
  syncDms: "sync-dms",
} as const;