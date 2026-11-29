/**
 * Lightweight latency & concurrency benchmark for Harvey API endpoints.
 * Usage: npx tsx scripts/load-benchmark.ts [baseUrl] [concurrency] [totalRequests]
 */
const baseUrl = (process.argv[2] ?? process.env["API_URL"] ?? "http://localhost:3001").replace(/\/$/, "");
const concurrency = Number(process.argv[3] ?? "20");
const totalRequests = Number(process.argv[4] ?? "200");

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx]!;
}

async function main() {
  const latencies: number[] = [];
  let errors = 0;
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const idx = nextIndex++;
      if (idx >= totalRequests) return;
      const start = performance.now();
      try {
        const res = await fetch(`${baseUrl}/health`);
        if (!res.ok) errors++;
      } catch {
        errors++;
      } finally {
        latencies.push(performance.now() - start);
      }
    }
  }

  const startAll = performance.now();
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const totalMs = performance.now() - startAll;

  latencies.sort((a, b) => a - b);
  const p50 = percentile(latencies, 50);
  const p95 = percentile(latencies, 95);
  const p99 = percentile(latencies, 99);

  console.log(
    JSON.stringify(
      {
        baseUrl,
        concurrency,
        totalRequests,
        errors,
        totalMs: Number(totalMs.toFixed(1)),
        p50Ms: Number(p50.toFixed(2)),
        p95Ms: Number(p95.toFixed(2)),
        p99Ms: Number(p99.toFixed(2)),
        p95Under500ms: p95 < 500,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
