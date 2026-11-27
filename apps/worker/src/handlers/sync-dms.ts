import crypto from "node:crypto";
import type { Job } from "bullmq";
import { and, eq } from "drizzle-orm";
import { workspaceConnector } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { syncDmsConnectorToMatter, type DmsRemoteItem } from "../../../api/src/modules/admin/dms-sync";

export interface SyncDmsJobData {
  workspaceId: string;
  connectorId: string;
  matterId: string;
  actorId: string;
  traceId?: string;
  overrideItems?: DmsRemoteItem[];
}

export async function handleSyncDmsJob(db: DbClient, job: Job<SyncDmsJobData>) {
  const { workspaceId, connectorId, matterId, actorId, overrideItems } = job.data;
  const [conn] = await db
    .select()
    .from(workspaceConnector)
    .where(and(eq(workspaceConnector.id, connectorId), eq(workspaceConnector.workspaceId, workspaceId)));

  if (!conn || !conn.enabled) {
    return { skipped: true, reason: "Connector missing or disabled" };
  }

  return syncDmsConnectorToMatter({
    db,
    workspaceId,
    connectorId: conn.id,
    connectorName: conn.name,
    matterId,
    actorId,
    traceId: job.data.traceId ?? crypto.randomUUID(),
    overrideItems,
  });
}
