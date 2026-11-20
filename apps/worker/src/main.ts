import { config as loadDotenv } from "dotenv";
import { fileURLToPath } from "node:url";
loadDotenv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });
import { logger } from "@harvey/shared";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { ingestDocument } from "./handlers/ingest-document";
import { embedChunks } from "./handlers/embed-chunks";
import { runWorkflow } from "./handlers/run-workflow";
import { runAgent } from "./handlers/run-agent";
import { QUEUE_NAMES } from "./queues";

const connection = new IORedis(process.env["REDIS_URL"] ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
const embedQueue = new Queue(QUEUE_NAMES.embedChunks, { connection });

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

ingestWorker.on("completed", (job) => logger.info({ jobId: job.id }, "ingest job completed"));
ingestWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "ingest job failed"));
embedWorker.on("completed", (job) => logger.info({ jobId: job.id }, "embed job completed"));
embedWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "embed job failed"));
runWorker.on("completed", (job) => logger.info({ jobId: job.id }, "run-workflow job completed"));
runWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "run-workflow job failed"));
agentWorker.on("completed", (job) => logger.info({ jobId: job.id }, "run-agent job completed"));
agentWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "run-agent job failed"));

// Update document status after ingestion: set to ready
// (handled inside ingestDocument? add status update there)

logger.info({ service: "worker" }, "harvey worker starting");

process.on("SIGTERM", async () => {
  logger.info({ service: "worker" }, "shutting down");
  await ingestWorker.close();
  await embedQueue.close();
  await embedWorker.close();
  await runWorker.close();
  await agentWorker.close();
  process.exit(0);
});