import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, desc, eq, isNull } from "drizzle-orm";
import { horizonAlert, matter } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { audit } from "@harvey/audit";
import { can } from "@harvey/permissions";
import crypto from "node:crypto";

export interface HorizonRoutesOptions {
  db: DbClient;
}

const DEFAULT_HORIZON_FEED = [
  {
    title: "EU AI Act — High-Risk Legal & Compliance Transparency Obligations",
    jurisdiction: "European Union",
    regulator: "European AI Office",
    practiceArea: "AI & Technology",
    significanceScore: 94,
    summary:
      "Requires documented human-oversight gates, audit logs, and source traceability for legal-decision support systems.",
    effectiveDate: "2026-08-02",
    sourceUrl: "https://eur-lex.europa.eu/",
  },
  {
    title: "SEC Cybersecurity & Material Incident 8-K Disclosure Guidance",
    jurisdiction: "United States",
    regulator: "U.S. SEC",
    practiceArea: "Corporate & Securities",
    significanceScore: 88,
    summary:
      "Clarifies 4-business-day materiality determination and board governance documentation for cyber incidents.",
    effectiveDate: "2026-12-01",
    sourceUrl: "https://www.sec.gov/edgar",
  },
  {
    title: "Delaware DGCL Amendments on Stockholder Agreements & M&A Covenants",
    jurisdiction: "Delaware",
    regulator: "Delaware General Assembly",
    practiceArea: "M&A / Corporate",
    significanceScore: 82,
    summary:
      "Confirms enforceability of governance/veto rights in stockholder agreements and clarifies lost-premium damages.",
    effectiveDate: "2026-08-01",
    sourceUrl: "https://legis.delaware.gov/",
  },
];

export const horizonRoutes: FastifyPluginAsync<HorizonRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  fastify.get<{ Querystring: { status?: string } }>("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const status = request.query?.status;

    const alerts = await db
      .select()
      .from(horizonAlert)
      .where(
        and(
          eq(horizonAlert.workspaceId, session.workspaceId),
          ...(status ? [eq(horizonAlert.status, status)] : []),
        ),
      )
      .orderBy(desc(horizonAlert.significanceScore), desc(horizonAlert.createdAt));

    return reply.send({ alerts, trace_id: traceId });
  });

  fastify.post("/scan", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);

    const existing = await db
      .select({ title: horizonAlert.title })
      .from(horizonAlert)
      .where(eq(horizonAlert.workspaceId, session.workspaceId));
    const existingTitles = new Set(existing.map((e) => e.title));

    const toInsert = DEFAULT_HORIZON_FEED.filter((item) => !existingTitles.has(item.title));
    const inserted =
      toInsert.length > 0
        ? await db
            .insert(horizonAlert)
            .values(
              toInsert.map((item) => ({
                workspaceId: session.workspaceId,
                ...item,
                status: "new",
                createdBy: session.userId,
              })),
            )
            .returning()
        : [];

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "horizon.scanned",
        resourceType: "workspace",
        resourceId: session.workspaceId,
        traceId,
        payload: { new_alerts: inserted.length },
      },
    });

    const allAlerts = await db
      .select()
      .from(horizonAlert)
      .where(eq(horizonAlert.workspaceId, session.workspaceId))
      .orderBy(desc(horizonAlert.significanceScore), desc(horizonAlert.createdAt));

    return reply.send({ alerts: allAlerts, added: inserted.length, trace_id: traceId });
  });

  fastify.patch<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = z
      .object({
        status: z.enum(["new", "reviewing", "actioned", "dismissed"]).optional(),
        linkedMatterId: z.string().uuid().nullable().optional(),
      })
      .parse(request.body ?? {});

    const [existing] = await db
      .select()
      .from(horizonAlert)
      .where(and(eq(horizonAlert.id, id), eq(horizonAlert.workspaceId, session.workspaceId)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Horizon alert not found", 404, traceId);

    if (body.linkedMatterId) {
      const [m] = await db
        .select()
        .from(matter)
        .where(and(eq(matter.id, body.linkedMatterId), eq(matter.workspaceId, session.workspaceId), isNull(matter.deletedAt)));
      if (!m) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "write",
        resource: { type: "matter", id: m.id, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const [updated] = await db
      .update(horizonAlert)
      .set({
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.linkedMatterId !== undefined ? { linkedMatterId: body.linkedMatterId } : {}),
        updatedAt: new Date(),
      })
      .where(eq(horizonAlert.id, id))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "horizon.alert_updated",
        resourceType: "horizon_alert",
        resourceId: id,
        traceId,
        payload: { status: updated.status, linked_matter_id: updated.linkedMatterId },
      },
    });

    return reply.send({ alert: updated, trace_id: traceId });
  });
};
