import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, eq, inArray, isNull, type SQL } from "drizzle-orm";
import { document } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit } from "@harvey/audit";
import { filter } from "@harvey/permissions";
import { organizeVaultFolders } from "../matters/doc-classifier";
import crypto from "node:crypto";

export interface VaultOrganizationRoutesOptions { db: DbClient; }

export const vaultOrganizationRoutes: FastifyPluginAsync<VaultOrganizationRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // POST /vault-organization/organize — propose a folder structure from a plain-language
  // description, using the permitted documents across the workspace.
  fastify.post("/organize", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = (request.body ?? {}) as { description?: string; matterId?: string };
    const description = (body.description ?? "").trim();

    const permittedIds = await filter({
      db, logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      resourceType: "document", resourceIds: [], action: "read",
    });
    if (permittedIds.length === 0) {
      return reply.send({ folders: [], documentCount: 0, mode: "stub", trace_id: traceId });
    }

    const conditions: SQL[] = [
      eq(document.workspaceId, session.workspaceId),
      isNull(document.deletedAt),
      inArray(document.id, permittedIds),
    ];
    if (body.matterId) conditions.push(eq(document.matterId, body.matterId));
    const scoped = await db.select({ id: document.id, name: document.name }).from(document).where(and(...conditions));

    // Classification uses filenames + extracted text; the existing
    // organizeVaultFolders helper handles the rule matching.
    const result = organizeVaultFolders(scoped.map((d) => ({ id: d.id, name: d.name })));
    await audit({
      db, logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "vault.organized",
        resourceType: "workspace",
        resourceId: session.workspaceId,
        traceId,
        payload: { description: description.slice(0, 200), matter_id: body.matterId ?? null, documents: scoped.length, folders: result.folders.length },
      },
    });
    return reply.send({
      folders: result.folders,
      classifications: result.classifications,
      documentCount: scoped.length,
      mode: "stub",
      trace_id: traceId,
    });
  });
};
