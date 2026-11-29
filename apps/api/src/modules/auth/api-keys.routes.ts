import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import crypto from "node:crypto";
import { apiKey } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { generateApiKey } from "./api-keys.service";

export interface ApiKeysRoutesOptions {
  db: DbClient;
}

const createKeySchema = z.object({
  name: z.string().min(1).max(120),
  scopes: z.array(z.string().min(1).max(80)).min(1).max(30),
  expires_in_days: z.number().int().min(1).max(365).optional(),
});

export const apiKeysRoutes: FastifyPluginAsync<ApiKeysRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /auth/api-keys — list non-revoked keys (prefix only, never hash)
  fastify.get("/", async (request) => {
    const session = requireSession(request);
    const rows = await db
      .select({
        id: apiKey.id,
        name: apiKey.name,
        keyPrefix: apiKey.keyPrefix,
        scopes: apiKey.scopes,
        createdBy: apiKey.createdBy,
        lastUsedAt: apiKey.lastUsedAt,
        expiresAt: apiKey.expiresAt,
        createdAt: apiKey.createdAt,
      })
      .from(apiKey)
      .where(and(eq(apiKey.workspaceId, session.workspaceId), isNull(apiKey.revokedAt)))
      .orderBy(desc(apiKey.createdAt));

    return {
      api_keys: rows.map((r) => ({
        id: r.id,
        name: r.name,
        key_prefix: r.keyPrefix,
        scopes: r.scopes,
        created_by: r.createdBy,
        last_used_at: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
        expires_at: r.expiresAt ? r.expiresAt.toISOString() : null,
        created_at: r.createdAt.toISOString(),
      })),
    };
  });

  // POST /auth/api-keys — create scoped API key inheriting creator's permissions
  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = createKeySchema.parse(request.body);

    const { rawKey, keyPrefix, keyHash } = generateApiKey();
    const expiresAt = body.expires_in_days
      ? new Date(Date.now() + body.expires_in_days * 24 * 60 * 60 * 1000)
      : null;

    const [created] = await db
      .insert(apiKey)
      .values({
        workspaceId: session.workspaceId,
        name: body.name,
        keyPrefix,
        keyHash,
        scopes: body.scopes,
        createdBy: session.userId,
        expiresAt,
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.API_KEY_CREATED,
        resourceType: "api_key",
        resourceId: created.id,
        traceId,
        payload: { name: created.name, key_prefix: keyPrefix, scopes: body.scopes },
      },
    });

    return reply.status(201).send({
      id: created.id,
      name: created.name,
      key_prefix: keyPrefix,
      api_key: rawKey, // returned once on creation
      scopes: created.scopes,
      expires_at: created.expiresAt ? created.expiresAt.toISOString() : null,
    });
  });

  // DELETE /auth/api-keys/:id — revoke key
  fastify.delete<{ Params: { id: string } }>("/:id", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);

    const [existing] = await db
      .select()
      .from(apiKey)
      .where(
        and(
          eq(apiKey.id, request.params.id),
          eq(apiKey.workspaceId, session.workspaceId),
          isNull(apiKey.revokedAt),
        ),
      );
    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, "API key not found", 404, traceId);
    }

    if (existing.createdBy !== session.userId && session.role !== "owner" && session.role !== "admin") {
      throw new AppError(ErrorCode.FORBIDDEN, "Not permitted to revoke this API key", 403, traceId);
    }

    await db
      .update(apiKey)
      .set({ revokedAt: new Date(), updatedAt: new Date() })
      .where(eq(apiKey.id, existing.id));

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.API_KEY_REVOKED,
        resourceType: "api_key",
        resourceId: existing.id,
        traceId,
        payload: { key_prefix: existing.keyPrefix },
      },
    });

    return { revoked: true, id: existing.id };
  });
};
