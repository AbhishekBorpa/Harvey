import { auditEvent } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import type { Logger } from "@harvey/shared";

export type AuditEvent = {
  workspaceId: string;
  actorId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  traceId: string;
  payload?: Record<string, unknown>;
};

export type AuditDatabase = Pick<DbClient, "insert">;

export interface WriteOptions {
  db: AuditDatabase;
  logger: Logger;
  event: AuditEvent;
}

/**
 * Append one audit event. Audit is append-only and synchronous — losing an
 * event is a P1 incident, so a failed insert throws and fails the request.
 */
export async function write(opts: WriteOptions): Promise<void> {
  const { db, logger, event } = opts;
  logger.debug(
    { action: event.action, resource: event.resourceType, traceId: event.traceId },
    "audit.write",
  );

  if (!db) {
    logger.error({ ...event }, "audit.write failed — no db (P1 incident)");
    throw new Error("audit.write: database unavailable");
  }

  try {
    await db.insert(auditEvent).values({
      workspaceId: event.workspaceId,
      actorId: event.actorId,
      action: event.action,
      resourceType: event.resourceType,
      resourceId: event.resourceId,
      traceId: event.traceId,
      payload: event.payload,
    });
  } catch (err) {
    logger.error({ err, ...event }, "audit.write failed — P1 incident");
    throw err;
  }
}
