import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import crypto from "node:crypto";
import { dmsSyncMapping } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import {
  DmsAdapterNotConfiguredError,
  getDmsTwoWayAdapter,
  verifyDmsWebhookSignature,
  type DmsTwoWayProvider,
} from "./dms-two-way.adapters";
import {
  decideDmsPush,
  requestDmsPush,
  resolveDmsConflict,
  syncDmsAclToMatter,
} from "./dms-two-way.service";

export interface DmsRoutesOptions {
  db: DbClient;
  onWebhookQueued?: (event: { provider: DmsTwoWayProvider; workspaceId: string; payload: unknown }) => Promise<void>;
}

const providerEnum = z.enum(["imanage", "netdocuments"]);

const pushSchema = z.object({
  provider: providerEnum,
  matter_id: z.string().uuid(),
  document_id: z.string().uuid(),
  external_id: z.string().min(1).max(200).optional(),
  matter_external_id: z.string().min(1).max(200).optional(),
});

const decidePushSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

const resolveConflictSchema = z.object({
  resolution: z.enum(["keep_local", "keep_remote"]),
});

const aclSyncSchema = z.object({
  provider: providerEnum,
  matter_id: z.string().uuid(),
  external_matter_id: z.string().min(1).max(200),
});

export const dmsRoutes: FastifyPluginAsync<DmsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /dms/mappings
  fastify.get("/mappings", async (request) => {
    const session = requireSession(request);
    const rows = await db
      .select()
      .from(dmsSyncMapping)
      .where(and(eq(dmsSyncMapping.workspaceId, session.workspaceId), isNull(dmsSyncMapping.deletedAt)))
      .orderBy(desc(dmsSyncMapping.updatedAt));

    return {
      mappings: rows.map((r) => ({
        id: r.id,
        provider: r.provider,
        matter_id: r.matterId,
        document_id: r.documentId,
        external_id: r.externalId,
        external_version: r.externalVersion,
        local_version: r.localVersion,
        conflict_status: r.conflictStatus,
        last_synced_at: r.lastSyncedAt ? r.lastSyncedAt.toISOString() : null,
      })),
    };
  });

  // POST /dms/push — creates pending approval row before external write-back
  fastify.post("/push", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = pushSchema.parse(request.body);

    const res = await requestDmsPush({
      db,
      workspaceId: session.workspaceId,
      userId: session.userId,
      matterId: body.matter_id,
      documentId: body.document_id,
      provider: body.provider,
      externalId: body.external_id,
      matterExternalId: body.matter_external_id,
      traceId,
    });

    return reply.status(202).send(res);
  });

  // POST /dms/pushes/:approvalId/decide — approve/reject and execute write-back
  fastify.post<{ Params: { approvalId: string } }>("/pushes/:approvalId/decide", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = decidePushSchema.parse(request.body);

    try {
      return await decideDmsPush({
        db,
        workspaceId: session.workspaceId,
        approverId: session.userId,
        approvalId: request.params.approvalId,
        decision: body.decision,
        traceId,
      });
    } catch (err) {
      if (err instanceof DmsAdapterNotConfiguredError) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, err.message, 422, traceId);
      }
      throw err;
    }
  });

  // POST /dms/conflicts/:mappingId/resolve
  fastify.post<{ Params: { mappingId: string } }>("/conflicts/:mappingId/resolve", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = resolveConflictSchema.parse(request.body);

    return resolveDmsConflict({
      db,
      workspaceId: session.workspaceId,
      userId: session.userId,
      mappingId: request.params.mappingId,
      resolution: body.resolution,
      traceId,
    });
  });

  // POST /dms/acl-sync — sync external DMS ACLs into matter_acl
  fastify.post("/acl-sync", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    if (session.role !== "owner" && session.role !== "admin") {
      throw new AppError(ErrorCode.FORBIDDEN, "Admin or owner role required", 403, traceId);
    }
    const body = aclSyncSchema.parse(request.body);
    try {
      return await syncDmsAclToMatter({
        db,
        workspaceId: session.workspaceId,
        matterId: body.matter_id,
        provider: body.provider,
        externalMatterId: body.external_matter_id,
        actorId: session.userId,
        traceId,
      });
    } catch (err) {
      if (err instanceof DmsAdapterNotConfiguredError) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, err.message, 422, traceId);
      }
      throw err;
    }
  });

  // POST /dms/webhooks/:provider — HMAC-verified DMS change notification
  fastify.post<{ Params: { provider: string } }>("/webhooks/:provider", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const parsedProvider = providerEnum.safeParse(request.params.provider);
    if (!parsedProvider.success) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Unsupported DMS provider", 400, traceId);
    }
    const provider = parsedProvider.data;
    const rawBody = typeof request.body === "string" ? request.body : JSON.stringify(request.body ?? {});
    const signature = request.headers["x-dms-signature"] as string | undefined;

    if (!verifyDmsWebhookSignature(provider, rawBody, signature)) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid or unconfigured DMS webhook signature", 401, traceId);
    }

    const body = (typeof request.body === "object" && request.body !== null ? request.body : {}) as {
      workspace_id?: string;
      event_type?: string;
    };
    const workspaceId = body.workspace_id;
    if (!workspaceId) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "workspace_id required in webhook payload", 400, traceId);
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId,
        action: AuditAction.DMS_WEBHOOK_RECEIVED,
        resourceType: "dms_webhook",
        traceId,
        payload: { provider, event_type: body.event_type ?? "change", configured: getDmsTwoWayAdapter(provider).isConfigured() },
      },
    });

    if (opts.onWebhookQueued) {
      await opts.onWebhookQueued({ provider, workspaceId, payload: body });
    }

    return reply.status(202).send({ accepted: true, provider });
  });
};
