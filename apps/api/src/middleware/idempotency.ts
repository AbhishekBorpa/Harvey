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
  "/drafts",
  "/threads",
  "/workflows",
  "/agents",
  "/review-tables",
  "/library",
  "/guidance",
  "/memory",
  "/intake",
  "/outlook",
  "/admin/users/invite",
];

function needsIdempotency(method: string, url: string): boolean {
  if (method !== "POST") return false;
  const path = url.split("?")[0] ?? url;
  if (/^\/(workflows|agents)\/runs\/[^/]+\/(approve|reject|cancel|nudge|nudge\/respond)$/.test(path)) {
    return false;
  }
  // These are idempotent-by-nature scan/classify/suggest operations — no Idempotency-Key required.
  if (
    path === "/horizon/scan" ||
    /^\/matters\/[^/]+\/documents\/classify$/.test(path) ||
    path === "/review-tables/suggest-columns" ||
    path === "/outlook/summarize" ||
    path === "/outlook/meeting-prep" ||
    /^\/admin\/connectors\/[^/]+\/sync$/.test(path)
  ) {
    return false;
  }
  const createsSpaceResource =
    path === "/spaces" ||
    path === "/spaces/" ||
    /^\/spaces\/[^/]+\/members$/.test(path) ||
    /^\/spaces\/[^/]+\/resources$/.test(path);
  return createsSpaceResource || mutationPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

function isSpaceInvitation(url: string): boolean {
  return /^\/spaces\/[^/]+\/members$/.test(url);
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

    if (
      typeof existing.responsePayload === "object" &&
      existing.responsePayload !== null &&
      !Array.isArray(existing.responsePayload) &&
      (existing.responsePayload as Record<string, unknown>)["inviteLinkUnavailableOnReplay"] === true
    ) {
      reply.status(409).send({
        error: {
          code: "invitation_link_unavailable",
          message: "The one-time invitation link cannot be replayed. Revoke the invitation and create a new one.",
          trace_id: request.id,
        },
      });
      await audit({
        db,
        logger,
        event: {
          workspaceId: request.session.workspaceId,
          actorId: request.session.userId,
          action: AuditAction.IDEMPOTENCY_REPLAY,
          resourceType: "idempotency",
          traceId: request.id,
          payload: { key, method: request.method, path: request.url, invitation_link_withheld: true },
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
    if (
      isSpaceInvitation(request.url) &&
      typeof responsePayload === "object" &&
      responsePayload !== null &&
      !Array.isArray(responsePayload) &&
      "inviteToken" in responsePayload
    ) {
      const safePayload: Record<string, unknown> = {
        ...(responsePayload as Record<string, unknown>),
      };
      delete safePayload["inviteToken"];
      safePayload["inviteLinkUnavailableOnReplay"] = true;
      responsePayload = safePayload;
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
