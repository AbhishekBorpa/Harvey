import { logger } from "@harvey/shared";
import { createDbClient } from "@harvey/db";
import { executeRun } from "@harvey/runner";

export async function runWorkflow(job: { runId: string }) {
  const db = createDbClient(process.env["DATABASE_URL"]!);
  await executeRun(db, job.runId);
  logger.info({ runId: job.runId }, "run-workflow: done");
}