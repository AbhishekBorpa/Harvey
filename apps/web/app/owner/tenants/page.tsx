import { ProvisionDialog } from "@/components/owner/provision-dialog";
import { TenantsTable } from "@/components/owner/tenants-table";
import { createDbClient, plan, tenant as tenantTable } from "@harvey/db";
import { asc, eq } from "drizzle-orm";
import type { Tenant } from "@/lib/owner/types";

export default async function TenantsPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const rows = await db.select().from(tenantTable).leftJoin(plan, eq(tenantTable.planId, plan.id)).orderBy(asc(tenantTable.createdAt));
  const tenants: Tenant[] = rows.map(({ tenant: row, plan: planRow }) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan: (planRow?.name ?? "Trial") as Tenant["plan"],
    region: row.region,
    status: row.status as Tenant["status"],
    seatsUsed: 0,
    seatsLimit: 0,
    documents: 0,
    runs30d: 0,
    createdAt: row.createdAt.toISOString().slice(0, 10),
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
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Tenants</h1>
          <p className="ad-subtitle">
            Provision, configure and manage workspaces. Tenant document content
            is never available here.
          </p>
        </div>
        <ProvisionDialog />
      </div>

      <TenantsTable tenants={tenants} />
    </main>
  );
}
