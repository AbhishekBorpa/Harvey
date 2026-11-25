import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, eq } from "drizzle-orm";
import {
  tenant,
  tenantDomain,
  plan,
  entitlement,
  tenantOverride,
  adminAudit,
  usageEvent,
  usageRollup,
  spendCap,
  model,
  routingRule,
  connector,
  connectorTenant,
  supportSession,
  featureFlag,
  incident,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { check, limit } from "@harvey/entitlements";

const tenantSchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(60),
  region: z.string().min(1).max(40).default("us-east-1"),
  plan_id: z.string().uuid().optional(),
  status: z.enum(["trial", "active", "suspended", "archived"]).default("trial"),
});

export interface OwnerRoutesOptions {
  db: DbClient;
}

export const ownerRoutes: FastifyPluginAsync<OwnerRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireOwner(request: FastifyRequest) {
    const sessionId = request.cookies?.["owner_session"];
    if (!sessionId) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Owner session required", 401, request.id);
    }
    return sessionId;
  }

  async function writeAudit(
    actorId: string,
    action: string,
    targetType: string,
    targetId: string | undefined,
    reason: string,
    payload: unknown,
    traceId: string,
  ) {
    await db.insert(adminAudit).values({
      actorId,
      action,
      targetType,
      targetId: targetId ?? null,
      reason,
      payload: payload as any,
      traceId,
    });
  }

  // GET /owner/tenants
  fastify.get("/tenants", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(tenant).orderBy(asc(tenant.createdAt));
    return reply.send({ tenants: rows, trace_id: traceId });
  });

  // GET /owner/tenants/:id
  fastify.get<{ Params: { id: string } }>("/tenants/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const [row] = await db.select().from(tenant).where(eq(tenant.id, request.params.id));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Tenant not found", 404, traceId);
    const domains = await db.select().from(tenantDomain).where(eq(tenantDomain.tenantId, row.id));
    const overrides = await db.select().from(tenantOverride).where(eq(tenantOverride.tenantId, row.id));
    return reply.send({ tenant: row, domains, overrides, trace_id: traceId });
  });

  // POST /owner/tenants
  fastify.post<{ Body: z.infer<typeof tenantSchema> & { reason: string } }>(
    "/tenants",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({ ...tenantSchema.shape, reason: z.string().min(1) }).parse(request.body);

      const [created] = await db
        .insert(tenant)
        .values({
          name: body.name,
          slug: body.slug,
          region: body.region,
          planId: body.plan_id,
          status: body.status,
        })
        .returning();

      await writeAudit(actor, "tenant.created", "tenant", created.id, body.reason, { name: created.name, slug: created.slug }, traceId);
      return reply.status(201).send({ tenant: created, trace_id: traceId });
    },
  );

  // PATCH /owner/tenants/:id  (status changes etc.)
  fastify.patch<{ Params: { id: string }; Body: { status?: string; plan_id?: string; reason: string } }>(
    "/tenants/:id",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z
        .object({ status: z.string().optional(), plan_id: z.string().uuid().optional(), reason: z.string().min(1) })
        .parse(request.body);

      const [existing] = await db.select().from(tenant).where(eq(tenant.id, request.params.id));
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Tenant not found", 404, traceId);

      const [updated] = await db
        .update(tenant)
        .set({
          ...(body.status ? { status: body.status } : {}),
          ...(body.plan_id ? { planId: body.plan_id } : {}),
          updatedAt: new Date(),
        })
        .where(eq(tenant.id, request.params.id))
        .returning();

      await writeAudit(actor, "tenant.updated", "tenant", updated.id, body.reason, body, traceId);
      return reply.send({ tenant: updated, trace_id: traceId });
    },
  );

  // DELETE /owner/tenants/:id  (soft delete, requires name typing handled in UI; API requires reason)
  fastify.delete<{ Params: { id: string }; Body: { reason: string } }>(
    "/tenants/:id",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({ reason: z.string().min(1) }).parse(request.body ?? {});
      const [existing] = await db.select().from(tenant).where(eq(tenant.id, request.params.id));
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Tenant not found", 404, traceId);
      await db
        .update(tenant)
        .set({ status: "archived", deletedAt: new Date(), graceUntil: new Date(Date.now() + 30 * 86400000), updatedAt: new Date() })
        .where(eq(tenant.id, request.params.id));
      await writeAudit(actor, "tenant.deleted", "tenant", request.params.id, body.reason, { name: existing.name }, traceId);
      return reply.send({ ok: true, trace_id: traceId });
    },
  );

  // Plans
  fastify.get("/plans", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const plans = await db.select().from(plan);
    const ents = await db.select().from(entitlement);
    return reply.send({ plans, entitlements: ents, trace_id: traceId });
  });

  // Admin audit
  fastify.get("/audit", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(adminAudit).orderBy(asc(adminAudit.createdAt));
    return reply.send({ events: rows, trace_id: traceId });
  });

  // Entitlement check (used by edge policy gate). Exposed for debugging.
  fastify.get<{ Querystring: { tenant_id: string; key: string } }>(
    "/entitlements/check",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      requireOwner(request);
      const { tenant_id, key } = request.query;
      const allowed = await check(db, tenant_id, key);
      const lim = await limit(db, tenant_id, key);
      return reply.send({ tenant_id, key, allowed, limit: lim, trace_id: traceId });
    },
  );

  // ---------- Usage & cost ----------
  fastify.post<{ Body: { tenant_id: string; kind: string; quantity: number; cost_usd?: string; model?: string; trace_id?: string } }>(
    "/usage/events",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      requireOwner(request);
      const body = z.object({
        tenant_id: z.string().uuid(),
        kind: z.string().min(1),
        quantity: z.number().int().nonnegative(),
        cost_usd: z.string().optional(),
        model: z.string().optional(),
        trace_id: z.string().optional(),
      }).parse(request.body);
      const [row] = await db.insert(usageEvent).values({
        tenantId: body.tenant_id,
        kind: body.kind,
        quantity: body.quantity,
        costUsd: body.cost_usd ?? "0",
        model: body.model,
        traceId: body.trace_id ?? traceId,
      }).returning();
      return reply.status(201).send({ event: row, trace_id: traceId });
    },
  );

  fastify.get<{ Querystring: { tenant_id?: string } }>("/usage/events", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const { tenant_id } = request.query;
    const rows = tenant_id
      ? await db.select().from(usageEvent).where(eq(usageEvent.tenantId, tenant_id))
      : await db.select().from(usageEvent);
    return reply.send({ events: rows, trace_id: traceId });
  });

  fastify.get("/usage/rollup", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(usageRollup);
    return reply.send({ rollups: rows, trace_id: traceId });
  });

  fastify.get("/spend/caps", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(spendCap);
    return reply.send({ caps: rows, trace_id: traceId });
  });

  fastify.post<{ Body: { tenant_id: string; period: string; limit_usd: string; action?: string; reason: string } }>(
    "/spend/caps",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({
        tenant_id: z.string().uuid(),
        period: z.enum(["daily", "monthly"]),
        limit_usd: z.string(),
        action: z.enum(["warn", "stop"]).optional(),
        reason: z.string().min(1),
      }).parse(request.body);
      const [row] = await db.insert(spendCap).values({
        tenantId: body.tenant_id,
        period: body.period,
        limitUsd: body.limit_usd,
        action: body.action ?? "warn",
      }).returning();
      await writeAudit(actor, "spend.cap_set", "spend_cap", row.id, body.reason, body, traceId);
      return reply.status(201).send({ cap: row, trace_id: traceId });
    },
  );

  // ---------- Models ----------
  fastify.get("/models", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(model);
    return reply.send({ models: rows, trace_id: traceId });
  });

  fastify.patch<{ Params: { id: string }; Body: { status?: string; reason: string } }>(
    "/models/:id",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({ status: z.string().optional(), reason: z.string().min(1) }).parse(request.body);
      const [existing] = await db.select().from(model).where(eq(model.id, request.params.id));
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Model not found", 404, traceId);
      const [updated] = await db.update(model).set({
        ...(body.status ? { status: body.status } : {}),
        updatedAt: new Date(),
      }).where(eq(model.id, request.params.id)).returning();
      await writeAudit(actor, "model.updated", "model", request.params.id, body.reason, body, traceId);
      return reply.send({ model: updated, trace_id: traceId });
    },
  );

  fastify.get("/models/routing", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(routingRule);
    return reply.send({ rules: rows, trace_id: traceId });
  });

  fastify.put<{ Params: { task: string }; Body: { chain: string[]; reason: string } }>(
    "/models/routing/:task",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({ chain: z.array(z.string()), reason: z.string().min(1) }).parse(request.body);
      const [existing] = await db.select().from(routingRule).where(eq(routingRule.task, request.params.task));
      let row;
      if (existing) {
        [row] = await db.update(routingRule).set({ chain: body.chain, updatedAt: new Date(), updatedBy: actor }).where(eq(routingRule.task, request.params.task)).returning();
      } else {
        [row] = await db.insert(routingRule).values({ task: request.params.task, chain: body.chain, updatedBy: actor }).returning();
      }
      await writeAudit(actor, "routing.updated", "routing_rule", row.id, body.reason, body, traceId);
      return reply.send({ rule: row, trace_id: traceId });
    },
  );

  // ---------- Connectors ----------
  fastify.get("/connectors", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(connector);
    return reply.send({ connectors: rows, trace_id: traceId });
  });

  fastify.patch<{ Params: { id: string }; Body: { global_enabled?: boolean; status?: string; reason: string } }>(
    "/connectors/:id",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({ global_enabled: z.boolean().optional(), status: z.string().optional(), reason: z.string().min(1) }).parse(request.body);
      const [existing] = await db.select().from(connector).where(eq(connector.id, request.params.id));
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Connector not found", 404, traceId);
      const [updated] = await db.update(connector).set({
        ...(body.global_enabled !== undefined ? { globalEnabled: body.global_enabled } : {}),
        ...(body.status ? { status: body.status } : {}),
        updatedAt: new Date(),
      }).where(eq(connector.id, request.params.id)).returning();
      await writeAudit(actor, "connector.updated", "connector", request.params.id, body.reason, body, traceId);
      return reply.send({ connector: updated, trace_id: traceId });
    },
  );

  fastify.get<{ Params: { id: string } }>("/connectors/:id/tenants", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(connectorTenant).where(eq(connectorTenant.connectorId, request.params.id));
    return reply.send({ enablements: rows, trace_id: traceId });
  });

  fastify.put<{ Params: { id: string; tenantId: string }; Body: { enabled: boolean; reason: string } }>(
    "/connectors/:id/tenants/:tenantId",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({ enabled: z.boolean(), reason: z.string().min(1) }).parse(request.body);
      const [existing] = await db.select().from(connectorTenant).where(
        and(eq(connectorTenant.connectorId, request.params.id), eq(connectorTenant.tenantId, request.params.tenantId)),
      );
      let row;
      if (existing) {
        [row] = await db.update(connectorTenant).set({ enabled: body.enabled, enabledBy: actor, updatedAt: new Date() }).where(eq(connectorTenant.id, existing.id)).returning();
      } else {
        [row] = await db.insert(connectorTenant).values({ connectorId: request.params.id, tenantId: request.params.tenantId, enabled: body.enabled, enabledBy: actor }).returning();
      }
      await writeAudit(actor, "connector.tenant_toggled", "connector_tenant", row.id, body.reason, body, traceId);
      return reply.send({ enablement: row, trace_id: traceId });
    },
  );

  // ---------- Support sessions ----------
  fastify.get("/support/sessions", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(supportSession);
    return reply.send({ sessions: rows, trace_id: traceId });
  });

  fastify.post<{ Body: { tenant_id: string; scope: string; reason: string; duration_hours: number; requested_by: string } }>(
    "/support/sessions",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      requireOwner(request);
      const body = z.object({
        tenant_id: z.string().uuid(),
        scope: z.enum(["read", "full"]),
        reason: z.string().min(1),
        duration_hours: z.number().int().min(1).max(4),
        requested_by: z.string().min(1),
      }).parse(request.body);
      const [row] = await db.insert(supportSession).values({
        tenantId: body.tenant_id,
        requestedBy: body.requested_by,
        scope: body.scope,
        reason: body.reason,
        status: "requested",
        expiresAt: new Date(Date.now() + body.duration_hours * 3600000),
      }).returning();
      return reply.status(201).send({ session: row, trace_id: traceId });
    },
  );

  fastify.patch<{ Params: { id: string }; Body: { status: string; approved_by?: string; reason: string } }>(
    "/support/sessions/:id",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({ status: z.string(), approved_by: z.string().optional(), reason: z.string().min(1) }).parse(request.body);
      const [existing] = await db.select().from(supportSession).where(eq(supportSession.id, request.params.id));
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Session not found", 404, traceId);
      const [updated] = await db.update(supportSession).set({
        status: body.status,
        ...(body.approved_by ? { approvedBy: body.approved_by } : {}),
        updatedAt: new Date(),
      }).where(eq(supportSession.id, request.params.id)).returning();
      await writeAudit(actor, "support.session_updated", "support_session", request.params.id, body.reason, body, traceId);
      return reply.send({ session: updated, trace_id: traceId });
    },
  );

  // ---------- Feature flags ----------
  fastify.get("/flags", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(featureFlag);
    return reply.send({ flags: rows, trace_id: traceId });
  });

  fastify.post<{ Body: { key: string; scope?: string; scope_ref?: string; enabled: boolean; rollout?: number; owner?: string; expires_at?: string; reason: string } }>(
    "/flags",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({
        key: z.string().min(1),
        scope: z.string().optional(),
        scope_ref: z.string().optional(),
        enabled: z.boolean(),
        rollout: z.number().int().min(0).max(100).optional(),
        owner: z.string().optional(),
        expires_at: z.string().optional(),
        reason: z.string().min(1),
      }).parse(request.body);
      const [row] = await db.insert(featureFlag).values({
        key: body.key,
        scope: body.scope ?? "global",
        scopeRef: body.scope_ref,
        enabled: body.enabled,
        rollout: body.rollout ?? 100,
        owner: body.owner ?? actor,
        expiresAt: body.expires_at ? new Date(body.expires_at) : null,
      }).returning();
      await writeAudit(actor, "flag.created", "feature_flag", row.id, body.reason, body, traceId);
      return reply.status(201).send({ flag: row, trace_id: traceId });
    },
  );

  fastify.patch<{ Params: { id: string }; Body: { enabled?: boolean; rollout?: number; reason: string } }>(
    "/flags/:id",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({ enabled: z.boolean().optional(), rollout: z.number().int().min(0).max(100).optional(), reason: z.string().min(1) }).parse(request.body);
      const [existing] = await db.select().from(featureFlag).where(eq(featureFlag.id, request.params.id));
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Flag not found", 404, traceId);
      const [updated] = await db.update(featureFlag).set({
        ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
        ...(body.rollout !== undefined ? { rollout: body.rollout } : {}),
        updatedAt: new Date(),
      }).where(eq(featureFlag.id, request.params.id)).returning();
      await writeAudit(actor, "flag.updated", "feature_flag", request.params.id, body.reason, body, traceId);
      return reply.send({ flag: updated, trace_id: traceId });
    },
  );

  // ---------- Incidents / reliability ----------
  fastify.get("/incidents", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireOwner(request);
    const rows = await db.select().from(incident);
    return reply.send({ incidents: rows, trace_id: traceId });
  });

  fastify.post<{ Body: { title: string; severity?: string; banner?: string; pause_new_runs?: boolean; global_disable_connector?: string; global_disable_model?: string; reason: string } }>(
    "/incidents",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({
        title: z.string().min(1),
        severity: z.string().optional(),
        banner: z.string().optional(),
        pause_new_runs: z.boolean().optional(),
        global_disable_connector: z.string().optional(),
        global_disable_model: z.string().optional(),
        reason: z.string().min(1),
      }).parse(request.body);
      const [row] = await db.insert(incident).values({
        title: body.title,
        severity: body.severity ?? "minor",
        banner: body.banner,
        pauseNewRuns: body.pause_new_runs ?? false,
        globalDisableConnector: body.global_disable_connector,
        globalDisableModel: body.global_disable_model,
      }).returning();
      await writeAudit(actor, "incident.opened", "incident", row.id, body.reason, body, traceId);
      return reply.status(201).send({ incident: row, trace_id: traceId });
    },
  );

  fastify.patch<{ Params: { id: string }; Body: { status?: string; reason: string } }>(
    "/incidents/:id",
    async (request, reply) => {
      const traceId = request.id ?? crypto.randomUUID();
      const actor = requireOwner(request);
      const body = z.object({ status: z.string().optional(), reason: z.string().min(1) }).parse(request.body);
      const [existing] = await db.select().from(incident).where(eq(incident.id, request.params.id));
      if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Incident not found", 404, traceId);
      const [updated] = await db.update(incident).set({
        ...(body.status ? { status: body.status } : {}),
        ...(body.status === "resolved" ? { resolvedAt: new Date() } : {}),
        updatedAt: new Date(),
      }).where(eq(incident.id, request.params.id)).returning();
      await writeAudit(actor, "incident.updated", "incident", request.params.id, body.reason, body, traceId);
      return reply.send({ incident: updated, trace_id: traceId });
    },
  );

  // Need imports for new tables
  // (imported below via destructured require at top? ensure imports present)

  logger.info("owner routes registered");
};