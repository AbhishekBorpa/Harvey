import { logger } from "@harvey/shared";

logger.info({ service: "worker" }, "harvey worker starting");

// Placeholder — real job handlers in M2+
// ingest-document, embed-chunks, run-workflow, run-agent, execute-tool, export-table

process.on("SIGTERM", () => {
  logger.info({ service: "worker" }, "shutting down");
  process.exit(0);
});
