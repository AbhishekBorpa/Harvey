import { config as loadDotenv } from "dotenv";
import { fileURLToPath } from "node:url";
loadDotenv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });
import { logger } from "@harvey/shared";
import { createDbClient } from "@harvey/db";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { ingestDocument } from "./handlers/ingest-document";
import { embedChunks } from "./handlers/embed-chunks";
import { runWorkflow } from "./handlers/run-workflow";
import { runAgent } from "./handlers/run-agent";
import { extractReviewTable } from "./handlers/extract-review-table";
import { handleSyncDmsJob, type SyncDmsJobData } from "./handlers/sync-dms";
import {
  dispatchTrigger,
  syncActiveTriggers,
  type DispatchTriggerInput,
} from "./handlers/trigger-scheduler";
import { QUEUE_NAMES } from "./queues";

const db = createDbClient(process.env["DATABASE_URL"]!);
const connection = new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
const embedQueue = new Queue(QUEUE_NAMES.embedChunks, { connection });
const triggerQueue = new Queue(QUEUE_NAMES.triggerScheduler, { connection });

const ingestWorker = new Worker(
  QUEUE_NAMES.ingestDocument,
  async (job) => {
    logger.info({ jobId: job.id }, "ingest job started");
    await ingestDocument(job.data as { documentId: string; version: number });
    await embedQueue.add("embed", job.data, { jobId: `${job.id}-embed` });
  },
  { connection },
);

const embedWorker = new Worker(
  QUEUE_NAMES.embedChunks,
  async (job) => {
    logger.info({ jobId: job.id }, "embed job started");
    await embedChunks(job.data as { documentId: string; version: number });
  },
  { connection },
);

const runWorker = new Worker(
  QUEUE_NAMES.runWorkflow,
  async (job) => {
    logger.info({ jobId: job.id }, "run-workflow job started");
    await runWorkflow(job.data as { runId: string });
  },
  { connection },
);

const agentWorker = new Worker(
  QUEUE_NAMES.runAgent,
  async (job) => {
    logger.info({ jobId: job.id }, "run-agent job started");
    await runAgent(job.data as { runId: string });
  },
  { connection },
);

const reviewTableExtractionWorker = new Worker(
  QUEUE_NAMES.extractReviewTable,
  async (job) => {
    logger.info({ jobId: job.id }, "review-table extraction job started");
    await extractReviewTable(job.data as { extractionId: string });
  },
  { connection },
);

const triggerWorker = new Worker(
  QUEUE_NAMES.triggerScheduler,
  async (job) => {
    logger.info({ jobId: job.id, data: job.data }, "trigger-scheduler job started");
    await dispatchTrigger(db, job.data as DispatchTriggerInput);
  },
  { connection },
);

const syncDmsWorker = new Worker(
  QUEUE_NAMES.syncDms,
  async (job) => {
    logger.info({ jobId: job.id }, "sync-dms job started");
    await handleSyncDmsJob(db, job as unknown as import("bullmq").Job<SyncDmsJobData>);
  },
  { connection },
);

ingestWorker.on("completed", (job) => logger.info({ jobId: job.id }, "ingest job completed"));
ingestWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "ingest job failed"));
embedWorker.on("completed", (job) => logger.info({ jobId: job.id }, "embed job completed"));
embedWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "embed job failed"));
runWorker.on("completed", (job) => logger.info({ jobId: job.id }, "run-workflow job completed"));
runWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "run-workflow job failed"));
agentWorker.on("completed", (job) => logger.info({ jobId: job.id }, "run-agent job completed"));
agentWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "run-agent job failed"));
reviewTableExtractionWorker.on("completed", (job) => logger.info({ jobId: job.id }, "review-table extraction job completed"));
reviewTableExtractionWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "review-table extraction job failed"));
triggerWorker.on("completed", (job) => logger.info({ jobId: job.id }, "trigger-scheduler job completed"));
triggerWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "trigger-scheduler job failed"));

// Sync all active schedule triggers on worker startup and periodically thereafter
await syncActiveTriggers(db, triggerQueue).catch((err) => {
  logger.error({ err }, "trigger-scheduler: initial sync failed");
});

const triggerSyncInterval = setInterval(() => {
  void syncActiveTriggers(db, triggerQueue).catch((err) => {
    logger.error({ err }, "trigger-scheduler: periodic sync failed");
  });
}, 60_000);

logger.info({ service: "worker" }, "harvey worker starting");

async function shutdown() {
  logger.info({ service: "worker" }, "shutting down");
  clearInterval(triggerSyncInterval);
  await ingestWorker.close();
  await embedQueue.close();
  await embedWorker.close();
  await runWorker.close();
  await agentWorker.close();
  await reviewTableExtractionWorker.close();
  await triggerWorker.close();
  await syncDmsWorker.close();
  await triggerQueue.close();
  await connection.quit();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
