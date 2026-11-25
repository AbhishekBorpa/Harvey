import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { intakeRequest, matter, matterAcl } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import crypto from "node:crypto";

export interface IntakeRoutesOptions {
  db: DbClient;
}

export function computeRoutingQueue(practiceArea: string, urgency: string): string {
  if (urgency === "critical") return "Expedited GC Escalation";
  const area = practiceArea.toLowerCase();
  if (area.includes("privacy") || area.includes("cyber") || area.includes("data")) {
    return "Privacy & Cyber Triage";
  }
  if (area.includes("m&a") || area.includes("corporate")) {
    return "Corporate & Transactions Desk";
  }
  if (area.includes("litigation") || area.includes("dispute")) {
    return "Litigation & Investigations Desk";
  }
  if (area.includes("employment") || area.includes("labor")) {
    return "Employment & Labor Counsel";
  }
  return "Commercial Contracting Queue";
}

const createIntakeSchema = z.object({
  title: z.string().trim().min(1).max(200),
  requesterName: z.string().trim().min(1).max(120),
  requesterEmail: z.string().email().max(200),
  department: z.string().trim().min(1).max(120).optional().default("Commercial"),
  practiceArea: z.string().trim().min(1).max(120).optional().default("Commercial"),
  urgency: z.enum(["low", "normal", "high", "critical"]).optional().default("normal"),
  description: z.string().trim().min(1).max(4000),
});

const patchIntakeSchema = z.object({
  status: z.enum(["new", "triaged", "in_progress", "converted", "closed"]).optional(),
  urgency: z.enum(["low", "normal", "high", "critical"]).optional(),
  assignedUserId: z.string().uuid().nullable().optional(),
  convertToMatter: z.boolean().optional(),
});

export const intakeRoutes: FastifyPluginAsync<IntakeRoutesOptions> = async (fastify, opts) => {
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

    const requests = await db
      .select()
      .from(intakeRequest)
      .where(
        and(
          eq(intakeRequest.workspaceId, session.workspaceId),
          ...(status ? [eq(intakeRequest.status, status)] : []),
        ),
      )
      .orderBy(desc(intakeRequest.createdAt));

    return reply.send({ requests, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = createIntakeSchema.parse(request.body ?? {});

    const routingQueue = computeRoutingQueue(body.practiceArea, body.urgency);
    const [created] = await db
      .insert(intakeRequest)
      .values({
        workspaceId: session.workspaceId,
        title: body.title,
        requesterName: body.requesterName,
        requesterEmail: body.requesterEmail,
        department: body.department,
        practiceArea: body.practiceArea,
        urgency: body.urgency,
        description: body.description,
        routingQueue,
        assignedUserId: session.userId,
        status: "triaged",
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "intake.created",
        resourceType: "intake_request",
        resourceId: created.id,
        traceId,
        payload: { routing_queue: routingQueue, urgency: created.urgency },
      },
    });

    return reply.status(201).send({ request: created, trace_id: traceId });
  });

  fastify.patch<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const body = patchIntakeSchema.parse(request.body ?? {});

    const [existing] = await db
      .select()
      .from(intakeRequest)
      .where(and(eq(intakeRequest.id, id), eq(intakeRequest.workspaceId, session.workspaceId)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Intake request not found", 404, traceId);

    let convertedMatterId = existing.convertedMatterId;
    let nextStatus = body.status ?? existing.status;

    if (body.convertToMatter && !convertedMatterId) {
      const [createdMatter] = await db
        .insert(matter)
        .values({
          workspaceId: session.workspaceId,
          name: existing.title,
          client: existing.department,
          number: `INT-${existing.id.slice(0, 6).toUpperCase()}`,
          leadUserId: session.userId,
        })
        .returning();

      await db.insert(matterAcl).values({
        matterId: createdMatter.id,
        principalType: "user",
        principalId: session.userId,
        level: "manage",
      });

      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.MATTER_CREATED,
          resourceType: "matter",
          resourceId: createdMatter.id,
          traceId,
          payload: { source_intake_id: existing.id },
        },
      });

      convertedMatterId = createdMatter.id;
      nextStatus = "converted";
    }

    const nextUrgency = body.urgency ?? existing.urgency;
    const nextQueue = computeRoutingQueue(existing.practiceArea, nextUrgency);

    const [updated] = await db
      .update(intakeRequest)
      .set({
        status: nextStatus,
        urgency: nextUrgency,
        routingQueue: nextQueue,
        ...(body.assignedUserId !== undefined ? { assignedUserId: body.assignedUserId } : {}),
        convertedMatterId,
        updatedAt: new Date(),
      })
      .where(eq(intakeRequest.id, id))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: body.convertToMatter ? "intake.converted_to_matter" : "intake.updated",
        resourceType: "intake_request",
        resourceId: id,
        traceId,
        payload: { status: updated.status, converted_matter_id: updated.convertedMatterId },
      },
    });

    return reply.send({ request: updated, trace_id: traceId });
  });
};
