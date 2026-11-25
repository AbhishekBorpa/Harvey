import { ModelsTable } from "@/components/owner/models-table";
import { createDbClient, model } from "@harvey/db";
import { asc } from "drizzle-orm";
import type { ModelRow } from "@/lib/owner/types";

export default async function ModelsPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const rows = await db.select().from(model).orderBy(asc(model.name));
  const initialRows: ModelRow[] = rows.map((row) => ({
    id: row.id,
    provider: row.provider,
    name: row.name,
    context: String(row.context),
    costIn: Number(row.costIn),
    costOut: Number(row.costOut),
    status: row.status as ModelRow["status"],
    latencyClass: row.latencyClass,
    enabled: row.status !== "killed",
  }));
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Model catalogue</h1>
          <p className="ad-subtitle">
            Provider, cost, latency and status. Kill switches take effect at
            runtime, without a deploy.
          </p>
        </div>
      </div>
      <ModelsTable initialRows={initialRows} />
    </main>
  );
}
