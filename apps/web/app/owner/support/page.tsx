import { SupportSessions } from "@/components/owner/support-sessions";
import { createDbClient, supportSession, tenant } from "@harvey/db";
import { asc, eq } from "drizzle-orm";
import type { SupportSession as SupportSessionType } from "@/lib/owner/types";

export default async function SupportPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const tenants = await db.select().from(tenant).orderBy(asc(tenant.createdAt));
  const rows = await db.select().from(supportSession).innerJoin(tenant, eq(supportSession.tenantId, tenant.id)).orderBy(asc(supportSession.createdAt));
  const sessions: SupportSessionType[] = rows.map(({ support_session: row, tenant: tenantRow }) => ({
    id: row.id,
    tenant: tenantRow.name,
    requestedBy: row.requestedBy,
    approvedBy: row.approvedBy,
    scope: row.scope as "read" | "full",
    reason: row.reason,
    durationHours: row.expiresAt ? Math.max(1, Math.ceil((row.expiresAt.getTime() - row.createdAt.getTime()) / 3_600_000)) : 1,
    expiresAt: row.expiresAt?.toISOString() ?? new Date(row.createdAt.getTime() + 3_600_000).toISOString(),
    status: row.status === "requested"
      ? "pending"
      : row.status === "approved" || row.status === "active"
        ? "active"
        : row.status === "rejected"
          ? "denied"
          : "expired",
  }));
  return <SupportSessions initialSessions={sessions} initialTenants={tenants.map((row) => ({ id: row.id, name: row.name }))} />;
}
