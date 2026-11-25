import { AuditTable } from "@/components/owner/audit-table";
import { createDbClient, adminAudit } from "@harvey/db";
import { asc } from "drizzle-orm";
import type { AdminAuditEvent } from "@/lib/owner/types";

export default async function AdminAuditPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const rows = await db.select().from(adminAudit).orderBy(asc(adminAudit.createdAt));
  const events: AdminAuditEvent[] = rows.map((row) => ({
    id: row.id,
    actor: row.actorId,
    action: row.action as AdminAuditEvent["action"],
    targetType: row.targetType,
    target: row.targetId ?? row.targetType,
    reason: row.reason,
    traceId: row.traceId,
    createdAt: row.createdAt.toISOString(),
  }));
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Admin audit</h1>
          <p className="ad-subtitle">
            Every owner action, with actor, reason and trace id. This log is
            append-only and never joins across tenants.
          </p>
        </div>
      </div>
      <AuditTable initialRows={events} />
    </main>
  );
}
