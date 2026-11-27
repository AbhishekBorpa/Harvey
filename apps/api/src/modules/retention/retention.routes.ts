import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import {
  retentionPolicy, clientMatter, matter, document, user,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit } from "@harvey/audit";
import crypto from "node:crypto";
import { upsertRetentionPolicySchema, estimateRetentionSchema } from "./retention.schemas";
import { resolveEffectiveRetention } from "./effective-policy";

export interface RetentionRoutesOptions { db: DbClient; }

export const retentionRoutes: FastifyPluginAsync<RetentionRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }
  async function requireAdmin(request: FastifyRequest) {
    const session = requireSession(request);
    const [u] = await db.select().from(user).where(eq(user.id, session.userId));
    if (!u || !["owner", "admin"].includes(u.role)) {
      throw new AppError(ErrorCode.FORBIDDEN, "Admin role required", 403, request.id);
    }
    return session;
  }

  // GET /retention/policies — list all policies with scope names
  fastify.get("/policies", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(retentionPolicy)
      .where(eq(retentionPolicy.workspaceId, session.workspaceId));
    const policies = await Promise.all(rows.map(async (p) => {
      let scopeName = "Entire workspace";
      if (p.scopeType === "matter") {
        scopeName = (await db.select({ name: matter.name }).from(matter).where(eq(matter.id, p.scopeId!)))[0]?.name ?? p.scopeId!;
      } else if (p.scopeType === "client_matter") {
        const cm = (await db.select({ client: clientMatter.client, name: clientMatter.name }).from(clientMatter).where(eq(clientMatter.id, p.scopeId!)))[0];
        scopeName = cm ? `${cm.client} — ${cm.name}` : p.scopeId!;
      }
      return { ...p, scope_name: scopeName };
    }));
    return reply.send({ policies, trace_id: traceId });
  });

  // GET /retention/effective — effective policy for a document scope
  fastify.get<{ Querystring: { matter_id?: string; client_matter_id?: string } }>("/effective", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const { matter_id, client_matter_id } = request.query;
    const effective = await resolveEffectiveRetention(db, session.workspaceId, matter_id, client_matter_id);
    return reply.send({ effective, trace_id: traceId });
  });

  // POST /retention/estimate — preview how many documents a proposed policy affects
  fastify.post("/estimate", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = estimateRetentionSchema.parse(request.body);

    const conditions = [eq(document.workspaceId, session.workspaceId)];
    if (body.scope_type === "matter" && body.scope_id) conditions.push(eq(document.matterId, body.scope_id));
    if (body.scope_type === "client_matter" && body.scope_id) conditions.push(eq(document.clientMatterId, body.scope_id));

    const docs = await db.select({ id: document.id, createdAt: document.createdAt, deletedAt: document.deletedAt })
      .from(document).where(and(...conditions));
    const active = docs.filter((d) => !d.deletedAt);
    const cutoff = Date.now() - body.retention_days * 24 * 60 * 60 * 1000;
    const eligibleForDeletion = active.filter((d) => d.createdAt.getTime() <= cutoff).length;
    const withinWindow = active.length - eligibleForDeletion;

    let scopeName = "Entire workspace";
    if (body.scope_type === "matter" && body.scope_id) {
      scopeName = (await db.select({ name: matter.name }).from(matter).where(eq(matter.id, body.scope_id)))[0]?.name ?? body.scope_id;
    } else if (body.scope_type === "client_matter" && body.scope_id) {
      const cm = (await db.select({ client: clientMatter.client, name: clientMatter.name }).from(clientMatter).where(eq(clientMatter.id, body.scope_id)))[0];
      scopeName = cm ? `${cm.client} — ${cm.name}` : body.scope_id;
    }

    return reply.send({
      estimate: {
        scope_type: body.scope_type,
        scope_id: body.scope_id ?? null,
        scope_name: scopeName,
        total_documents: active.length,
        eligible_for_deletion: eligibleForDeletion,
        within_retention_window: withinWindow,
        litigation_hold: body.litigation_hold,
        retention_days: body.retention_days,
        note: body.litigation_hold
          ? "Litigation hold is active — no documents will be deleted until it is lifted."
          : `${eligibleForDeletion} document(s) older than ${body.retention_days} days would become eligible for deletion.`,
      },
      trace_id: traceId,
    });
  });

  // PUT /retention/policies — create or update a policy
  fastify.put("/policies", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const body = upsertRetentionPolicySchema.parse(request.body);

    // Validate scope belongs to this workspace
    if (body.scope_type === "matter" && body.scope_id) {
      const exists = (await db.select({ id: matter.id }).from(matter).where(and(eq(matter.id, body.scope_id), eq(matter.workspaceId, session.workspaceId)))).length > 0;
      if (!exists) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }
    if (body.scope_type === "client_matter" && body.scope_id) {
      const exists = (await db.select({ id: clientMatter.id }).from(clientMatter).where(and(eq(clientMatter.id, body.scope_id), eq(clientMatter.workspaceId, session.workspaceId)))).length > 0;
      if (!exists) throw new AppError(ErrorCode.NOT_FOUND, "Client matter not found", 404, traceId);
    }

    const scopeId = body.scope_type === "workspace" ? null : body.scope_id!;
    const [existing] = await db.select().from(retentionPolicy).where(and(
      eq(retentionPolicy.workspaceId, session.workspaceId),
      eq(retentionPolicy.scopeType, body.scope_type),
      body.scope_type === "workspace" ? isNull(retentionPolicy.scopeId) : eq(retentionPolicy.scopeId, scopeId as string),
    ));

    let policy;
    if (existing) {
      [policy] = await db.update(retentionPolicy).set({
        retentionDays: body.retention_days,
        litigationHold: body.litigation_hold,
        description: body.description,
        updatedAt: new Date(),
      }).where(eq(retentionPolicy.id, existing.id)).returning();
    } else {
      [policy] = await db.insert(retentionPolicy).values({
        workspaceId: session.workspaceId,
        scopeType: body.scope_type,
        scopeId,
        retentionDays: body.retention_days,
        litigationHold: body.litigation_hold,
        description: body.description,
        createdBy: session.userId,
      }).returning();
    }
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: existing ? "retention_policy.updated" : "retention_policy.created",
        resourceType: "retention_policy",
        resourceId: policy.id,
        traceId,
        payload: { scope_type: body.scope_type, scope_id: scopeId, retention_days: body.retention_days, litigation_hold: body.litigation_hold },
      },
    });
    return reply.send({ policy, trace_id: traceId });
  });

  // DELETE /retention/policies/:id — remove a policy (revert to inherited)
  fastify.delete<{ Params: { id: string } }>("/policies/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = await requireAdmin(request);
    const id = z.string().uuid().parse(request.params.id);
    const [policy] = await db.select().from(retentionPolicy).where(and(
      eq(retentionPolicy.id, id),
      eq(retentionPolicy.workspaceId, session.workspaceId),
    ));
    if (!policy) throw new AppError(ErrorCode.NOT_FOUND, "Retention policy not found", 404, traceId);
    await db.delete(retentionPolicy).where(eq(retentionPolicy.id, id));
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "retention_policy.deleted",
        resourceType: "retention_policy",
        resourceId: id,
        traceId,
        payload: { scope_type: policy.scopeType, scope_id: policy.scopeId },
      },
    });
    return reply.send({ ok: true, trace_id: traceId });
  });
};
