import Link from "next/link";
import { RoutingTable } from "@/components/owner/routing-table";
import { createDbClient, routingRule } from "@harvey/db";
import { asc } from "drizzle-orm";
import type { RoutingRule as RoutingRuleType } from "@/lib/owner/types";

export default async function RoutingPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const rows = await db.select().from(routingRule).orderBy(asc(routingRule.task));
  const initialRules: RoutingRuleType[] = rows.map((row) => ({
    id: row.id,
    task: (["reason", "draft", "extract", "summarise", "verify"].includes(row.task)
      ? row.task
      : "reason") as RoutingRuleType["task"],
    chain: Array.isArray(row.chain) ? row.chain as string[] : [],
    updatedBy: row.updatedBy ?? "Owner console",
    updatedAt: row.updatedAt.toISOString(),
  }));
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <div className="mb-8 flex items-center gap-8">
            <Link href="/models" className="ad-link text-[11.5px]">Model catalogue</Link>
            <span className="text-faint">/</span>
            <span className="text-[11.5px] text-meta">Routing</span>
          </div>
          <h1 className="ad-title">Routing table</h1>
          <p className="ad-subtitle">
            One ordered fallback chain per task, with per-tenant overrides listed
            below.
          </p>
        </div>
      </div>
      <RoutingTable initialRules={initialRules} />
    </main>
  );
}
