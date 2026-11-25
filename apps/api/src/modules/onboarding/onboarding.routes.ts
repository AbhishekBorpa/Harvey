import { FastifyPluginAsync } from "fastify";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { workspace, user } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import type { StubIdentity } from "@harvey/identity";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { onboardingSchema } from "./onboarding.schemas";

export interface OnboardingRoutesOptions {
  db: DbClient;
  identity: StubIdentity;
}

export const onboardingRoutes: FastifyPluginAsync<OnboardingRoutesOptions> = async (fastify, opts) => {
  const { db, identity } = opts;

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const body = onboardingSchema.parse(request.body);

    const email = body.adminEmail.toLowerCase();
    const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
    if (existing.length > 0) {
      throw new AppError(ErrorCode.CONFLICT, "An account with this email already exists", 409, traceId);
    }

    const [ws] = await db.insert(workspace).values({
      name: body.firmName.trim(),
      region: body.region,
    }).returning();

    const [owner] = await db.insert(user).values({
      workspaceId: ws.id,
      email,
      name: email.split("@")[0],
      status: "active",
      role: "owner",
      idpSubject: `stub|${email}`,
    }).returning();

    const sessionId = await identity.createSession(owner.id, ws.id, ws.region);

    await audit({
      db,
      logger,
      event: {
        workspaceId: ws.id,
        actorId: owner.id,
        action: AuditAction.WORKSPACE_CREATED,
        resourceType: "workspace",
        resourceId: ws.id,
        traceId,
        payload: { firmName: body.firmName, region: body.region, seats: body.seats ?? null },
      },
    });

    logger.info({ traceId, workspaceId: ws.id, ownerId: owner.id }, "onboarding.workspace_created");

    return reply.status(201).send({
      workspaceId: ws.id,
      userId: owner.id,
      sessionId,
      traceId,
    });
  });
};
