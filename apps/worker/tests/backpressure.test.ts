import { describe, expect, it, vi } from "vitest";
import {
  checkQueueBackpressure,
  getQueueDepths,
  QueueBackpressureError,
} from "../src/backpressure";

describe("Queue backpressure", () => {
  it("allows enqueueing below MAX_QUEUE_DEPTH and throws 503 QueueBackpressureError when saturated", async () => {
    const healthyQueue = {
      name: "ingest-document",
      getJobCounts: vi.fn(async () => ({ waiting: 12, delayed: 3, active: 2 })),
    };
    expect(await checkQueueBackpressure(healthyQueue, 100)).toEqual({ depth: 15, maxDepth: 100 });

    const saturatedQueue = {
      name: "ingest-document",
      getJobCounts: vi.fn(async () => ({ waiting: 95, delayed: 10, active: 8 })),
    };
    await expect(checkQueueBackpressure(saturatedQueue, 100)).rejects.toBeInstanceOf(
      QueueBackpressureError,
    );
  });

  it("summarizes queue depths across worker queues", async () => {
    const summary = await getQueueDepths([
      {
        name: "ingest-document",
        getJobCounts: vi.fn(async () => ({ waiting: 4, active: 1, delayed: 0, failed: 2 })),
      },
    ]);
    expect(summary).toEqual([{ name: "ingest-document", waiting: 4, active: 1, delayed: 0, failed: 2 }]);
  });
});
