export interface QueueCountsLike {
  name: string;
  getJobCounts(...types: string[]): Promise<Record<string, number>>;
}

export class QueueBackpressureError extends Error {
  readonly statusCode = 503;
  readonly retryAfterSeconds = 15;
  constructor(
    public readonly queueName: string,
    public readonly depth: number,
    public readonly maxDepth: number,
  ) {
    super(`Queue "${queueName}" is overloaded (${depth}/${maxDepth} pending jobs); retry later`);
    this.name = "QueueBackpressureError";
  }
}

export async function checkQueueBackpressure(
  queue: QueueCountsLike,
  maxDepth = Number(process.env["MAX_QUEUE_DEPTH"] ?? "1000"),
): Promise<{ depth: number; maxDepth: number }> {
  const counts = await queue.getJobCounts("waiting", "delayed", "active");
  const depth = (counts["waiting"] ?? 0) + (counts["delayed"] ?? 0);
  if (depth >= maxDepth) {
    throw new QueueBackpressureError(queue.name, depth, maxDepth);
  }
  return { depth, maxDepth };
}

export async function getQueueDepths(queues: QueueCountsLike[]) {
  return Promise.all(
    queues.map(async (q) => {
      const counts = await q.getJobCounts("waiting", "active", "delayed", "failed");
      return {
        name: q.name,
        waiting: counts["waiting"] ?? 0,
        active: counts["active"] ?? 0,
        delayed: counts["delayed"] ?? 0,
        failed: counts["failed"] ?? 0,
      };
    }),
  );
}
