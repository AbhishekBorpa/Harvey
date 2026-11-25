import { notFound } from "next/navigation";
import Link from "next/link";
import { ConnectorDetail } from "@/components/owner/connector-detail";
import { StatusPill } from "@/components/owner/status-pill";
import { createDbClient, connector, connectorTenant, tenant as tenantTable } from "@harvey/db";
import { count, eq } from "drizzle-orm";
import type { Connector as ConnectorType } from "@/lib/owner/types";
import type { Tenant } from "@/lib/owner/types";

export default async function ConnectorPage({
  params,
}: {
  params: Promise<{ connectorId: string }>;
}) {
  const { connectorId } = await params;
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const [row] = await db.select().from(connector).where(eq(connector.id, connectorId));
  if (!row) notFound();
  const [enabledCount] = await db.select({ value: count() }).from(connectorTenant).where(eq(connectorTenant.connectorId, connectorId));
  const tenantRows = await db.select().from(tenantTable);
  const initialTenants: Tenant[] = tenantRows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan: "Trial",
    region: row.region,
    status: row.status as Tenant["status"],
    seatsUsed: 0,
    seatsLimit: 0,
    documents: 0,
    runs30d: 0,
    createdAt: row.createdAt.toISOString(),
    lastAdminAction: "No owner action recorded",
    idp: "Not configured",
    scimEnabled: false,
    domains: [],
    dataStores: [],
    connectors: [],
    spendCapUsd: 0,
    spend30dUsd: 0,
    overrides: [],
  }));
  const liveConnector: ConnectorType = {
    id: row.id,
    name: row.name,
    kind: row.kind as ConnectorType["kind"],
    scopes: Array.isArray(row.scopes) ? row.scopes as string[] : [],
    status: row.status === "ga" ? "certified" : row.status === "preview" ? "preview" : "disabled",
    partnerRef: row.partnerRef ?? "—",
    docsUrl: row.docsUrl ?? "",
    authFailureRate: 0,
    lastSync: "—",
    enabledTenants: enabledCount.value,
    errorSamples: [],
    certification: [],
  };

  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <div className="mb-8 flex items-center gap-8">
            <Link href="/connectors" className="ad-link text-[11.5px]">Connectors</Link>
            <span className="text-faint">/</span>
            <span className="text-[11.5px] text-meta">{liveConnector.id}</span>
          </div>
          <div className="flex items-center gap-12">
            <h1 className="ad-title">{liveConnector.name}</h1>
            <StatusPill
              label={liveConnector.status}
              tone={liveConnector.status === "certified" ? "green" : liveConnector.status === "preview" ? "amber" : "red"}
            />
          </div>
          <p className="ad-subtitle">
            {liveConnector.kind} connector · {liveConnector.scopes.length} scopes · partner reference {liveConnector.partnerRef}
          </p>
        </div>
      </div>
      <ConnectorDetail connector={liveConnector} initialTenants={initialTenants} />
    </main>
  );
}
