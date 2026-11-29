import crypto from "node:crypto";
import type { Job } from "bullmq";
import { and, eq } from "drizzle-orm";
import { workspaceConnector } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { syncDmsConnectorToMatter, normalizeDmsProvider, type DmsRemoteItem } from "../../../api/src/modules/admin/dms-sync";
import { syncDmsAclToMatter } from "../../../api/src/modules/dms/dms-two-way.service";
import { DmsAdapterNotConfiguredError } from "../../../api/src/modules/dms/dms-two-way.adapters";

export interface SyncDmsJobData {
  workspaceId: string;
  connectorId: string;
  matterId: string;
  actorId: string;
  traceId?: string;
  overrideItems?: DmsRemoteItem[];
  externalMatterId?: string;
}

export async function handleSyncDmsJob(db: DbClient, job: Job<SyncDmsJobData>) {
  const { workspaceId, connectorId, matterId, actorId, overrideItems, externalMatterId } = job.data;
  const traceId = job.data.traceId ?? crypto.randomUUID();
  const [conn] = await db
    .select()
    .from(workspaceConnector)
    .where(and(eq(workspaceConnector.id, connectorId), eq(workspaceConnector.workspaceId, workspaceId)));

  if (!conn || !conn.enabled) {
    return { skipped: true, reason: "Connector missing or disabled" };
  }

  const syncResult = await syncDmsConnectorToMatter({
    db,
    workspaceId,
    connectorId: conn.id,
    connectorName: conn.name,
    matterId,
    actorId,
    traceId,
    overrideItems,
  });

  const provider = normalizeDmsProvider(conn.name);
  let aclResult: { granted: number; revoked: number } | { skipped: string } | undefined;
  if (externalMatterId && (provider === "imanage" || provider === "netdocuments")) {
    try {
      aclResult = await syncDmsAclToMatter({
        db,
        workspaceId,
        matterId,
        provider,
        externalMatterId,
        actorId,
        traceId,
      });
    } catch (err) {
      if (err instanceof DmsAdapterNotConfiguredError) {
        aclResult = { skipped: err.message };
      } else {
        throw err;
      }
    }
  }

  return { ...syncResult, acl: aclResult };
}
