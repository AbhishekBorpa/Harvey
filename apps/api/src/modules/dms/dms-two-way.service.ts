import { and, desc, eq, isNull } from "drizzle-orm";
import {
  approval,
  dmsAclGrant,
  dmsSyncMapping,
  document,
  documentVersion,
  group,
  matterAcl,
  run,
  user,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { can } from "@harvey/permissions";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import {
  getDmsTwoWayAdapter,
  mapDmsRoleToMatterLevel,
  type DmsTwoWayProvider,
} from "./dms-two-way.adapters";

export async function requestDmsPush(params: {
  db: DbClient;
  workspaceId: string;
  userId: string;
  matterId: string;
  documentId: string;
  provider: DmsTwoWayProvider;
  externalId?: string;
  matterExternalId?: string;
  traceId: string;
}) {
  const allowed = await can({
    db: params.db,
    logger,
    user: { id: params.userId, workspaceId: params.workspaceId },
    action: "write",
    resource: { type: "matter", id: params.matterId, workspaceId: params.workspaceId },
  });
  if (!allowed) {
    throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, params.traceId);
  }

  const [doc] = await params.db
    .select()
    .from(document)
    .where(
      and(
        eq(document.id, params.documentId),
        eq(document.matterId, params.matterId),
        eq(document.workspaceId, params.workspaceId),
        isNull(document.deletedAt),
      ),
    );
  if (!doc) {
    throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, params.traceId);
  }

  const [ver] = await params.db
    .select()
    .from(documentVersion)
    .where(and(eq(documentVersion.documentId, doc.id), eq(documentVersion.version, doc.currentVersion)))
    .orderBy(desc(documentVersion.version))
    .limit(1);

  const [mapping] = await params.db
    .select()
    .from(dmsSyncMapping)
    .where(
      and(
        eq(dmsSyncMapping.workspaceId, params.workspaceId),
        eq(dmsSyncMapping.documentId, doc.id),
        eq(dmsSyncMapping.provider, params.provider),
        isNull(dmsSyncMapping.deletedAt),
      ),
    );

  if (mapping?.conflictStatus === "conflict") {
    throw new AppError(
      ErrorCode.CONFLICT,
      "DMS sync conflict must be resolved before pushing changes",
      409,
      params.traceId,
    );
  }

  const [runRow] = await params.db
    .insert(run)
    .values({
      workspaceId: params.workspaceId,
      kind: "dms_push",
      refId: doc.id,
      status: "awaiting_approval",
      startedAt: new Date(),
    })
    .returning();

  const payload = {
    provider: params.provider,
    matterId: params.matterId,
    documentId: doc.id,
    documentName: doc.name,
    localVersion: doc.currentVersion,
    content: ver?.extractedText ?? "",
    hash: doc.hash,
    externalId: params.externalId ?? mapping?.externalId ?? null,
    matterExternalId: params.matterExternalId ?? null,
    expectedExternalVersion: mapping?.externalVersion ?? null,
    requestedBy: params.userId,
  };

  const [approvalRow] = await params.db
    .insert(approval)
    .values({
      runId: runRow.id,
      action: "dms.push",
      payload,
      status: "pending",
    })
    .returning();

  await audit({
    db: params.db,
    logger,
    event: {
      workspaceId: params.workspaceId,
      actorId: params.userId,
      action: AuditAction.DMS_PUSH_REQUESTED,
      resourceType: "approval",
      resourceId: approvalRow.id,
      traceId: params.traceId,
      payload: {
        provider: params.provider,
        document_id: doc.id,
        matter_id: params.matterId,
        run_id: runRow.id,
      },
    },
  });

  return {
    approval_id: approvalRow.id,
    run_id: runRow.id,
    status: "pending" as const,
  };
}

export async function decideDmsPush(params: {
  db: DbClient;
  workspaceId: string;
  approverId: string;
  approvalId: string;
  decision: "approved" | "rejected";
  traceId: string;
}) {
  const [approvalRow] = await params.db
    .select()
    .from(approval)
    .where(eq(approval.id, params.approvalId));
  if (!approvalRow || approvalRow.action !== "dms.push") {
    throw new AppError(ErrorCode.NOT_FOUND, "DMS push approval not found", 404, params.traceId);
  }

  const [runRow] = await params.db
    .select()
    .from(run)
    .where(and(eq(run.id, approvalRow.runId), eq(run.workspaceId, params.workspaceId)));
  if (!runRow) {
    throw new AppError(ErrorCode.NOT_FOUND, "DMS push approval not found", 404, params.traceId);
  }

  if (approvalRow.status !== "pending") {
    throw new AppError(ErrorCode.CONFLICT, `Approval already ${approvalRow.status}`, 409, params.traceId);
  }

  const payload = approvalRow.payload as {
    provider: DmsTwoWayProvider;
    matterId: string;
    documentId: string;
    documentName: string;
    localVersion: number;
    content: string;
    externalId: string | null;
    matterExternalId: string | null;
    expectedExternalVersion: string | null;
  };

  const canManage = await can({
    db: params.db,
    logger,
    user: { id: params.approverId, workspaceId: params.workspaceId },
    action: "write",
    resource: { type: "matter", id: payload.matterId, workspaceId: params.workspaceId },
  });
  if (!canManage) {
    throw new AppError(ErrorCode.FORBIDDEN, "Not permitted to decide DMS push for this matter", 403, params.traceId);
  }

  if (params.decision === "rejected") {
    await params.db
      .update(approval)
      .set({ status: "rejected", decidedBy: params.approverId, decidedAt: new Date() })
      .where(eq(approval.id, approvalRow.id));
    await params.db
      .update(run)
      .set({ status: "cancelled", finishedAt: new Date() })
      .where(eq(run.id, runRow.id));
    return { approval_id: approvalRow.id, status: "rejected" as const };
  }

  const adapter = getDmsTwoWayAdapter(payload.provider);
  const pushed = await adapter.pushDocument({
    externalId: payload.externalId ?? undefined,
    matterExternalId: payload.matterExternalId ?? undefined,
    name: payload.documentName,
    content: payload.content,
    expectedExternalVersion: payload.expectedExternalVersion ?? undefined,
  });

  const now = new Date();
  const [existingMapping] = await params.db
    .select()
    .from(dmsSyncMapping)
    .where(
      and(
        eq(dmsSyncMapping.workspaceId, params.workspaceId),
        eq(dmsSyncMapping.documentId, payload.documentId),
        eq(dmsSyncMapping.provider, payload.provider),
        isNull(dmsSyncMapping.deletedAt),
      ),
    );

  if (existingMapping) {
    await params.db
      .update(dmsSyncMapping)
      .set({
        externalId: pushed.externalId,
        externalVersion: pushed.externalVersion,
        localVersion: payload.localVersion,
        lastSyncedHash: pushed.hash,
        conflictStatus: "none",
        lastSyncedAt: now,
        updatedAt: now,
      })
      .where(eq(dmsSyncMapping.id, existingMapping.id));
  } else {
    await params.db.insert(dmsSyncMapping).values({
      workspaceId: params.workspaceId,
      matterId: payload.matterId,
      documentId: payload.documentId,
      provider: payload.provider,
      externalId: pushed.externalId,
      externalVersion: pushed.externalVersion,
      localVersion: payload.localVersion,
      lastSyncedHash: pushed.hash,
      conflictStatus: "none",
      lastSyncedAt: now,
    });
  }

  await params.db
    .update(approval)
    .set({ status: "approved", decidedBy: params.approverId, decidedAt: now })
    .where(eq(approval.id, approvalRow.id));
  await params.db
    .update(run)
    .set({ status: "completed", finishedAt: now })
    .where(eq(run.id, runRow.id));

  await audit({
    db: params.db,
    logger,
    event: {
      workspaceId: params.workspaceId,
      actorId: params.approverId,
      action: AuditAction.DMS_PUSHED,
      resourceType: "document",
      resourceId: payload.documentId,
      traceId: params.traceId,
      payload: {
        provider: payload.provider,
        external_id: pushed.externalId,
        external_version: pushed.externalVersion,
        approval_id: approvalRow.id,
      },
    },
  });

  return {
    approval_id: approvalRow.id,
    status: "approved" as const,
    external_id: pushed.externalId,
    external_version: pushed.externalVersion,
  };
}

export async function syncDmsAclToMatter(params: {
  db: DbClient;
  workspaceId: string;
  matterId: string;
  provider: DmsTwoWayProvider;
  externalMatterId: string;
  actorId: string;
  traceId: string;
}) {
  const adapter = getDmsTwoWayAdapter(params.provider);
  const remoteAcls = await adapter.fetchAcls(params.externalMatterId);

  const wsUsers = await params.db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(eq(user.workspaceId, params.workspaceId));
  const wsGroups = await params.db
    .select({ id: group.id, name: group.name })
    .from(group)
    .where(eq(group.workspaceId, params.workspaceId));

  const userByEmail = new Map(wsUsers.map((u) => [u.email.toLowerCase(), u.id]));
  const groupByName = new Map(wsGroups.map((g) => [g.name.toLowerCase(), g.id]));

  const desiredKeys = new Set<string>();
  let granted = 0;

  for (const entry of remoteAcls) {
    const key = entry.externalPrincipal.toLowerCase();
    const principalId = entry.principalType === "group" ? groupByName.get(key) : userByEmail.get(key);
    if (!principalId) continue;

    const level = mapDmsRoleToMatterLevel(entry.role);
    desiredKeys.add(`${entry.principalType}:${principalId}`);

    const [existingAcl] = await params.db
      .select()
      .from(matterAcl)
      .where(
        and(
          eq(matterAcl.matterId, params.matterId),
          eq(matterAcl.principalType, entry.principalType),
          eq(matterAcl.principalId, principalId),
        ),
      );
    if (existingAcl) {
      await params.db.update(matterAcl).set({ level }).where(eq(matterAcl.id, existingAcl.id));
    } else {
      await params.db.insert(matterAcl).values({
        matterId: params.matterId,
        principalType: entry.principalType,
        principalId,
        level,
      });
    }

    const [existingGrant] = await params.db
      .select()
      .from(dmsAclGrant)
      .where(
        and(
          eq(dmsAclGrant.workspaceId, params.workspaceId),
          eq(dmsAclGrant.matterId, params.matterId),
          eq(dmsAclGrant.provider, params.provider),
          eq(dmsAclGrant.principalType, entry.principalType),
          eq(dmsAclGrant.principalId, principalId),
        ),
      );
    if (existingGrant) {
      await params.db
        .update(dmsAclGrant)
        .set({ level, updatedAt: new Date() })
        .where(eq(dmsAclGrant.id, existingGrant.id));
    } else {
      await params.db.insert(dmsAclGrant).values({
        workspaceId: params.workspaceId,
        matterId: params.matterId,
        provider: params.provider,
        externalPrincipal: entry.externalPrincipal,
        principalType: entry.principalType,
        principalId,
        level,
      });
    }
    granted++;
  }

  // Revoke stale DMS-originated grants no longer present upstream
  const previousGrants = await params.db
    .select()
    .from(dmsAclGrant)
    .where(
      and(
        eq(dmsAclGrant.workspaceId, params.workspaceId),
        eq(dmsAclGrant.matterId, params.matterId),
        eq(dmsAclGrant.provider, params.provider),
      ),
    );
  let revoked = 0;
  for (const prev of previousGrants) {
    if (!desiredKeys.has(`${prev.principalType}:${prev.principalId}`)) {
      await params.db
        .delete(matterAcl)
        .where(
          and(
            eq(matterAcl.matterId, params.matterId),
            eq(matterAcl.principalType, prev.principalType),
            eq(matterAcl.principalId, prev.principalId),
          ),
        );
      await params.db.delete(dmsAclGrant).where(eq(dmsAclGrant.id, prev.id));
      revoked++;
    }
  }

  await audit({
    db: params.db,
    logger,
    event: {
      workspaceId: params.workspaceId,
      actorId: params.actorId,
      action: AuditAction.DMS_ACL_SYNCED,
      resourceType: "matter",
      resourceId: params.matterId,
      traceId: params.traceId,
      payload: { provider: params.provider, granted, revoked },
    },
  });

  return { granted, revoked };
}

export async function resolveDmsConflict(params: {
  db: DbClient;
  workspaceId: string;
  userId: string;
  mappingId: string;
  resolution: "keep_local" | "keep_remote";
  traceId: string;
}) {
  const [mapping] = await params.db
    .select()
    .from(dmsSyncMapping)
    .where(
      and(
        eq(dmsSyncMapping.id, params.mappingId),
        eq(dmsSyncMapping.workspaceId, params.workspaceId),
        isNull(dmsSyncMapping.deletedAt),
      ),
    );
  if (!mapping) {
    throw new AppError(ErrorCode.NOT_FOUND, "DMS sync mapping not found", 404, params.traceId);
  }

  const allowed = await can({
    db: params.db,
    logger,
    user: { id: params.userId, workspaceId: params.workspaceId },
    action: "write",
    resource: { type: "matter", id: mapping.matterId, workspaceId: params.workspaceId },
  });
  if (!allowed) {
    throw new AppError(ErrorCode.NOT_FOUND, "DMS sync mapping not found", 404, params.traceId);
  }

  await params.db
    .update(dmsSyncMapping)
    .set({
      conflictStatus: "resolved",
      lastSyncedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(dmsSyncMapping.id, mapping.id));

  await audit({
    db: params.db,
    logger,
    event: {
      workspaceId: params.workspaceId,
      actorId: params.userId,
      action: AuditAction.DMS_CONFLICT_RESOLVED,
      resourceType: "dms_sync_mapping",
      resourceId: mapping.id,
      traceId: params.traceId,
      payload: { resolution: params.resolution, provider: mapping.provider, document_id: mapping.documentId },
    },
  });

  return {
    id: mapping.id,
    conflict_status: "resolved" as const,
    resolution: params.resolution,
  };
}
