import crypto from "node:crypto";
import fp from "fastify-plugin";
import { and, eq } from "drizzle-orm";
import { idempotencyRecord } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";

export interface IdempotencyMiddlewareOptions {
  db: DbClient;
}

const mutationPrefixes = [
  "/matters",
  "/documents",
  "/threads",
  "/workflows",
  "/agents",
  "/review-tables",
  "/library",
  "/guidance",
  "/admin/users/invite",
];

function needsIdempotency(method: string, url: string): boolean {
  return method === "POST" && mutationPrefixes.some((prefix) => url === prefix || url.startsWith(`${prefix}/`));
}

export const idempotencyMiddleware = fp(async (fastify, opts: IdempotencyMiddlewareOptions) => {
  const { db } = opts;

  fastify.addHook("preHandler", async (request, reply) => {
    if (!needsIdempotency(request.method, request.url) || !request.session) return;
    const rawKey = request.headers["idempotency-key"];
    const key = Array.isArray(rawKey) ? rawKey[0] : rawKey;
    if (!key?.trim()) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "Idempotency-Key required", 400, request.id);
    }

    const body = request.body ? JSON.stringify(request.body) : "{}";
    const requestHash = crypto.createHash("sha256").update(`${request.method}\n${request.url}\n${body}`).digest("hex");
    const [existing] = await db.select().from(idempotencyRecord).where(and(
      eq(idempotencyRecord.workspaceId, request.session.workspaceId),
      eq(idempotencyRecord.key, key),
    ));
    if (!existing) return;
    if (existing.requestHash !== requestHash || existing.method !== request.method || existing.path !== request.url) {
      reply.status(409).send({
        error: {
          code: "idempotency_conflict",
          message: "Idempotency-Key was reused with different request data",
          trace_id: request.id,
        },
      });
      return reply;
    }

    reply.status(Number(existing.responseStatus)).send(existing.responsePayload ?? {});
    await audit({
      db,
      logger,
      event: {
        workspaceId: request.session.workspaceId,
        actorId: request.session.userId,
        action: AuditAction.IDEMPOTENCY_REPLAY,
        resourceType: "idempotency",
        traceId: request.id,
        payload: { key, method: request.method, path: request.url, original_trace_id: existing.traceId },
      },
    });
    return reply;
  });

  fastify.addHook("onSend", async (request, reply, payload) => {
    if (!needsIdempotency(request.method, request.url) || !request.session) return payload;
    if (reply.statusCode < 200 || reply.statusCode >= 300) return payload;
    const rawKey = request.headers["idempotency-key"];
    const key = Array.isArray(rawKey) ? rawKey[0] : rawKey;
    if (!key?.trim()) return payload;

    const body = request.body ? JSON.stringify(request.body) : "{}";
    const requestHash = crypto.createHash("sha256").update(`${request.method}\n${request.url}\n${body}`).digest("hex");
    let responsePayload: unknown = payload;
    if (typeof payload === "string") {
      try {
        responsePayload = JSON.parse(payload);
      } catch {
        responsePayload = { body: payload };
      }
    }

    await db.insert(idempotencyRecord).values({
      workspaceId: request.session.workspaceId,
      key,
      method: request.method,
      path: request.url,
      requestHash,
      responseStatus: String(reply.statusCode),
      responsePayload: responsePayload as Record<string, unknown>,
      traceId: request.id,
    }).onConflictDoNothing();
    return payload;
  });
});
