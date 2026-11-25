import { ConnectorGrid } from "@/components/owner/connector-grid";
import { createDbClient, connector, connectorTenant } from "@harvey/db";
import { count, eq } from "drizzle-orm";
import type { Connector as ConnectorType } from "@/lib/owner/types";

export default async function ConnectorsPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const rows = await db.select().from(connector);
  const counts = await db.select({ connectorId: connectorTenant.connectorId, value: count() }).from(connectorTenant).where(eq(connectorTenant.enabled, true)).groupBy(connectorTenant.connectorId);
  const initialRows: ConnectorType[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind as ConnectorType["kind"],
    scopes: Array.isArray(row.scopes) ? row.scopes as string[] : [],
    status: row.status === "ga" ? "certified" : row.status === "preview" ? "preview" : "disabled",
    partnerRef: row.partnerRef ?? "—",
    docsUrl: row.docsUrl ?? "",
    authFailureRate: 0,
    lastSync: "—",
    enabledTenants: counts.find((countRow) => countRow.connectorId === row.id)?.value ?? 0,
    errorSamples: [],
    certification: [],
  }));
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Connector catalogue</h1>
          <p className="ad-subtitle">
            Connectors we offer, their health and per-tenant enablement. Error
            samples contain ids only — never document content.
          </p>
        </div>
      </div>
      <ConnectorGrid initialRows={initialRows} />
    </main>
  );
}
