import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, asc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import {
  sharedSpace,
  sharedSpaceMember,
  sharedSpaceResource,
  sharedSpaceApproval,
  sharedSpaceTemplate,
  document,
  matter,
  thread,
  reviewTable,
  user,
  workspace,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import type { StubIdentity } from "@harvey/identity";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import { can } from "@harvey/permissions";
import {
  createSpaceSchema,
  updateSpaceSchema,
  inviteSpaceMemberSchema,
  acceptSpaceInviteSchema,
  shareSpaceResourceSchema,
  decideSpaceApprovalSchema,
  revokeSpaceResourceSchema,
  createSpaceTemplateSchema,
  instantiateSpaceTemplateSchema,
  type UpdateSpaceInput,
} from "./spaces.schemas";
import crypto from "node:crypto";

export interface SpacesRoutesOptions { db: DbClient; identity: StubIdentity }

export const spacesRoutes: FastifyPluginAsync<SpacesRoutesOptions> = async (fastify, opts) => {
  const { db, identity } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  async function requireSpaceMember(request: FastifyRequest, spaceId: string) {
    const session = requireSession(request);
    const [space] = await db.select().from(sharedSpace).where(and(
      eq(sharedSpace.id, spaceId),
      eq(sharedSpace.workspaceId, session.workspaceId),
      eq(sharedSpace.status, "active"),
    ));
    if (!space) throw new AppError(ErrorCode.NOT_FOUND, "Space not found", 404, request.id);
    const [member] = await db.select().from(sharedSpaceMember).where(and(
      eq(sharedSpaceMember.spaceId, space.id),
      eq(sharedSpaceMember.workspaceId, session.workspaceId),
      eq(sharedSpaceMember.principalUserId, session.userId),
      eq(sharedSpaceMember.status, "active"),
    ));
    if (!member && space.ownerUserId !== session.userId) throw new AppError(ErrorCode.NOT_FOUND, "Space not found", 404, request.id);
    return {
      session,
      space,
      canManage: space.ownerUserId === session.userId || member?.role === "admin",
    };
  }

  async function requireSpaceManager(request: FastifyRequest, spaceId: string) {
    const access = await requireSpaceMember(request, spaceId);
    if (!access.canManage) {
      throw new AppError(ErrorCode.NOT_FOUND, "Space not found", 404, request.id);
    }
    return access;
  }

  fastify.get("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const owned = await db.select().from(sharedSpace).where(and(
      eq(sharedSpace.workspaceId, session.workspaceId),
      eq(sharedSpace.ownerUserId, session.userId),
    )).orderBy(asc(sharedSpace.createdAt));
    const memberships = await db.select().from(sharedSpaceMember).where(and(
      eq(sharedSpaceMember.workspaceId, session.workspaceId),
      eq(sharedSpaceMember.principalUserId, session.userId),
      eq(sharedSpaceMember.status, "active"),
    ));
    const memberSpaceIds = memberships.map((member) => member.spaceId);
    const shared = memberSpaceIds.length
      ? await db.select().from(sharedSpace).where(and(
          eq(sharedSpace.workspaceId, session.workspaceId),
          eq(sharedSpace.status, "active"),
        ))
      : [];
    const visible = [...owned, ...shared.filter((space) =>
      memberSpaceIds.includes(space.id) && !owned.some((ownedSpace) => ownedSpace.id === space.id),
    )];

    const spacesWithMeta = await Promise.all(visible.map(async (sp) => {
      const [mCount] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(sharedSpaceMember)
        .where(and(eq(sharedSpaceMember.spaceId, sp.id), eq(sharedSpaceMember.status, "active")));
      const [rCount] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(sharedSpaceResource)
        .where(and(eq(sharedSpaceResource.spaceId, sp.id), eq(sharedSpaceResource.status, "approved")));
      let mName: string | null = null;
      if (sp.matterId) {
        const [mat] = await db.select().from(matter).where(eq(matter.id, sp.matterId));
        if (mat) mName = mat.name;
      }
      return {
        ...sp,
        memberCount: mCount?.count ?? 1,
        resourceCount: rCount?.count ?? 0,
        matterName: mName,
      };
    }));

    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: "space.listed", resourceType: "space", traceId, payload: { count: visible.length } } });
    return reply.send({ spaces: spacesWithMeta, trace_id: traceId });
  });

  fastify.post("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    if (session.role === "guest") {
      throw new AppError(ErrorCode.FORBIDDEN, "Guests cannot create Spaces", 403, traceId);
    }
    const body = createSpaceSchema.parse(request.body);
    if (body.matterId) {
      const allowed = await can({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        action: "manage",
        resource: { type: "matter", id: body.matterId, workspaceId: session.workspaceId },
      });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }
    const space = await db.transaction(async (tx) => {
      const [created] = await tx.insert(sharedSpace).values({
        workspaceId: session.workspaceId,
        matterId: body.matterId,
        name: body.name,
        kind: body.kind,
        ownerUserId: session.userId,
      }).returning();
      await tx.insert(sharedSpaceMember).values({
        spaceId: created.id,
        workspaceId: session.workspaceId,
        principalUserId: session.userId,
        email: "owner",
        name: "Owner",
        role: "owner",
        level: "manage",
        status: "active",
        invitedBy: session.userId,
        acceptedAt: new Date(),
      });
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "space.created",
          resourceType: "space",
          resourceId: created.id,
          traceId,
          payload: { name: created.name, kind: created.kind, matterId: created.matterId },
        },
      });
      return created;
    });
    return reply.status(201).send({ space, trace_id: traceId });
  });

  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const { session, space, canManage } = await requireSpaceMember(request, request.params.id);
    const memberConditions = [
      eq(sharedSpaceMember.spaceId, space.id),
      eq(sharedSpaceMember.workspaceId, session.workspaceId),
    ];
    if (!canManage) memberConditions.push(eq(sharedSpaceMember.status, "active"));
    const members = await db.select({
      id: sharedSpaceMember.id,
      spaceId: sharedSpaceMember.spaceId,
      workspaceId: sharedSpaceMember.workspaceId,
      principalUserId: sharedSpaceMember.principalUserId,
      email: sharedSpaceMember.email,
      name: sharedSpaceMember.name,
      role: sharedSpaceMember.role,
      level: sharedSpaceMember.level,
      status: sharedSpaceMember.status,
      invitedBy: sharedSpaceMember.invitedBy,
      invitedAt: sharedSpaceMember.invitedAt,
      acceptedAt: sharedSpaceMember.acceptedAt,
      inviteExpiresAt: sharedSpaceMember.inviteExpiresAt,
      revokedAt: sharedSpaceMember.revokedAt,
      createdAt: sharedSpaceMember.createdAt,
      updatedAt: sharedSpaceMember.updatedAt,
    }).from(sharedSpaceMember).where(and(...memberConditions));
    const resourceConditions = [
      eq(sharedSpaceResource.spaceId, space.id),
      eq(sharedSpaceResource.workspaceId, session.workspaceId),
    ];
    if (!canManage) resourceConditions.push(eq(sharedSpaceResource.status, "approved"));
    const resources = await db.select().from(sharedSpaceResource).where(and(...resourceConditions));
    const enrichedResources = await Promise.all(resources.map(async (r) => {
      let resourceName = r.resourceId;
      let details: Record<string, unknown> | null = null;
      if (r.resourceType === "document") {
        const [doc] = await db.select().from(document).where(eq(document.id, r.resourceId));
        if (doc) {
          resourceName = doc.name;
          details = { size: doc.size, currentVersion: doc.currentVersion, mime: doc.mime };
        }
      } else if (r.resourceType === "matter") {
        const [m] = await db.select().from(matter).where(eq(matter.id, r.resourceId));
        if (m) {
          resourceName = m.name;
          details = { client: m.client, number: m.number };
        }
      }
      return {
        ...r,
        name: resourceName,
        details,
      };
    }));

    const availableDocuments = canManage
      ? await db
          .select({ id: document.id, name: document.name, matterId: document.matterId })
          .from(document)
          .where(and(eq(document.workspaceId, session.workspaceId), eq(document.status, "ready")))
          .limit(30)
      : [];

    const availableMatters = canManage
      ? await db
          .select({ id: matter.id, name: matter.name, client: matter.client })
          .from(matter)
          .where(and(eq(matter.workspaceId, session.workspaceId), eq(matter.status, "active")))
          .limit(20)
      : [];

    const approvals = canManage
      ? await db.select().from(sharedSpaceApproval).where(and(
          eq(sharedSpaceApproval.spaceId, space.id),
          eq(sharedSpaceApproval.workspaceId, session.workspaceId),
        )).orderBy(asc(sharedSpaceApproval.createdAt))
      : [];
    await audit({ db, logger, event: { workspaceId: session.workspaceId, actorId: session.userId, action: AuditAction.SPACE_VIEWED, resourceType: "space", resourceId: space.id, traceId } });
    return reply.send({
      space,
      members,
      resources: enrichedResources,
      approvals,
      canManage,
      availableDocuments,
      availableMatters,
      trace_id: traceId,
    });
  });

  fastify.patch<{ Params: { id: string }; Body: UpdateSpaceInput }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const { session, space } = await requireSpaceManager(request, request.params.id);
    const body = updateSpaceSchema.parse(request.body);

    const [updated] = await db
      .update(sharedSpace)
      .set({
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        updatedAt: new Date(),
      })
      .where(and(
        eq(sharedSpace.id, space.id),
        eq(sharedSpace.workspaceId, session.workspaceId),
      ))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.SPACE_UPDATED,
        resourceType: "space",
        resourceId: space.id,
        traceId,
        payload: { changes: body },
      },
    });

    return reply.send({ space: updated, trace_id: traceId });
  });

  fastify.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const { session, space } = await requireSpaceManager(request, request.params.id);

    const [archived] = await db
      .update(sharedSpace)
      .set({
        status: "archived",
        updatedAt: new Date(),
      })
      .where(and(
        eq(sharedSpace.id, space.id),
        eq(sharedSpace.workspaceId, session.workspaceId),
      ))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.SPACE_DELETED,
        resourceType: "space",
        resourceId: space.id,
        traceId,
        payload: { name: space.name, status: "archived" },
      },
    });

    return reply.send({ space: archived, trace_id: traceId });
  });

  fastify.post<{ Params: { id: string } }>("/:id/members", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const { session, space } = await requireSpaceManager(request, request.params.id);
    const body = inviteSpaceMemberSchema.parse(request.body);
    if (body.role === "admin") {
      if (session.role !== "owner" && session.role !== "admin") {
        throw new AppError(ErrorCode.FORBIDDEN, "Only workspace administrators can invite Space managers", 403, traceId);
      }
      const [managerAccount] = await db.select({ id: user.id }).from(user).where(and(
        eq(user.workspaceId, session.workspaceId),
        sql`lower(${user.email}) = ${body.email}`,
        eq(user.status, "active"),
        isNull(user.deletedAt),
        inArray(user.role, ["owner", "admin"]),
      ));
      if (!managerAccount) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, "Space managers must already have an active administrator account", 400, traceId);
      }
    }
    const [existingMember] = await db.select({ id: sharedSpaceMember.id }).from(sharedSpaceMember).where(and(
      eq(sharedSpaceMember.spaceId, space.id),
      inArray(sharedSpaceMember.status, ["active", "invited"]),
      sql`lower(${sharedSpaceMember.email}) = ${body.email}`,
    ));
    if (existingMember) throw new AppError(ErrorCode.CONFLICT, "This email already has Space access or a pending invitation", 409, traceId);
    const inviteToken = crypto.randomBytes(32).toString("base64url");
    const tokenHash = crypto.createHash("sha256").update(inviteToken).digest("hex");
    const inviteExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const result = await db.transaction(async (tx) => {
      const [member] = await tx.insert(sharedSpaceMember).values({
        spaceId: space.id,
        workspaceId: session.workspaceId,
        email: body.email,
        name: body.name,
        role: body.role,
        level: body.level,
        status: "invited",
        invitedBy: session.userId,
        inviteTokenHash: tokenHash,
        inviteExpiresAt,
      }).returning();
      const [approvalRow] = await tx.insert(sharedSpaceApproval).values({
        spaceId: space.id,
        workspaceId: session.workspaceId,
        action: "invite_member",
        payload: { memberId: member.id },
        status: "pending",
        requestedBy: session.userId,
      }).returning();
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "space.member_invited",
          resourceType: "space_member",
          resourceId: member.id,
          traceId,
          payload: { space_id: space.id, email: body.email, role: body.role, level: body.level, approval_id: approvalRow.id },
        },
      });
      return { member, approval: approvalRow };
    });
    return reply.status(201).send({
      member: {
        id: result.member.id,
        spaceId: result.member.spaceId,
        email: result.member.email,
        name: result.member.name,
        role: result.member.role,
        level: result.member.level,
        status: result.member.status,
        invitedAt: result.member.invitedAt,
        inviteExpiresAt: result.member.inviteExpiresAt,
      },
      approval: result.approval,
      inviteToken,
      approvalRequired: true,
      trace_id: traceId,
    });
  });

  fastify.post("/accept", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const { token } = acceptSpaceInviteSchema.parse(request.body);
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const accepted = await db.transaction(async (tx) => {
      const now = new Date();
      const [member] = await tx.select().from(sharedSpaceMember).where(and(
        eq(sharedSpaceMember.inviteTokenHash, tokenHash),
        eq(sharedSpaceMember.status, "invited"),
        gt(sharedSpaceMember.inviteExpiresAt, now),
      ));
      if (!member) throw new AppError(ErrorCode.NOT_FOUND, "Invitation is invalid or expired", 404, traceId);
      const [space] = await tx.select().from(sharedSpace).where(and(
        eq(sharedSpace.id, member.spaceId),
        eq(sharedSpace.workspaceId, member.workspaceId),
        eq(sharedSpace.status, "active"),
      ));
      if (!space) throw new AppError(ErrorCode.NOT_FOUND, "Invitation is invalid or expired", 404, traceId);

      const inviteApprovals = await tx.select().from(sharedSpaceApproval).where(and(
        eq(sharedSpaceApproval.spaceId, space.id),
        eq(sharedSpaceApproval.workspaceId, space.workspaceId),
        eq(sharedSpaceApproval.action, "invite_member"),
        eq(sharedSpaceApproval.status, "approved"),
      ));
      const isApproved = inviteApprovals.some((approvalRow) =>
        typeof approvalRow.payload === "object" &&
        approvalRow.payload !== null &&
        !Array.isArray(approvalRow.payload) &&
        (approvalRow.payload as Record<string, unknown>)["memberId"] === member.id,
      );
      if (!isApproved) {
        throw new AppError(ErrorCode.CONFLICT, "The Space invitation is awaiting approval", 409, traceId);
      }

      const [existingUser] = await tx.select().from(user).where(and(
        eq(user.workspaceId, space.workspaceId),
        sql`lower(${user.email}) = ${member.email}`,
        isNull(user.deletedAt),
      ));
      if (existingUser && !request.session) {
        throw new AppError(ErrorCode.UNAUTHORIZED, "Sign in with the invited account to accept this invitation", 401, traceId);
      }
      if (request.session && (!existingUser || request.session.userId !== existingUser.id)) {
        throw new AppError(ErrorCode.FORBIDDEN, "Sign in with the invited account to accept this invitation", 403, traceId);
      }
      if (existingUser && existingUser.status !== "active") {
        throw new AppError(ErrorCode.FORBIDDEN, "This account cannot accept the invitation", 403, traceId);
      }
      if (!existingUser && request.session) {
        throw new AppError(ErrorCode.FORBIDDEN, "Sign out before accepting this invitation", 403, traceId);
      }
      if (!existingUser && member.role === "admin") {
        throw new AppError(ErrorCode.FORBIDDEN, "Space manager invitations require an existing administrator account", 403, traceId);
      }

      const [invitee] = existingUser
        ? [existingUser]
        : await tx.insert(user).values({
            workspaceId: space.workspaceId,
            email: member.email,
            name: member.name ?? member.email.split("@")[0] ?? member.email,
            status: "active",
            role: "guest",
            idpSubject: `space-invite|${member.id}`,
          }).returning();
      const [claimed] = await tx.update(sharedSpaceMember).set({
        principalUserId: invitee.id,
        status: "active",
        acceptedAt: now,
        inviteTokenHash: null,
        inviteExpiresAt: null,
        updatedAt: now,
      }).where(and(
        eq(sharedSpaceMember.id, member.id),
        eq(sharedSpaceMember.status, "invited"),
        eq(sharedSpaceMember.inviteTokenHash, tokenHash),
        gt(sharedSpaceMember.inviteExpiresAt, now),
      )).returning();
      if (!claimed) throw new AppError(ErrorCode.CONFLICT, "Invitation has already been accepted", 409, traceId);

      const [workspaceRow] = await tx.select().from(workspace).where(eq(workspace.id, space.workspaceId));
      if (!workspaceRow) throw new AppError(ErrorCode.NOT_FOUND, "Invitation is invalid or expired", 404, traceId);
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: space.workspaceId,
          actorId: invitee.id,
          action: "space.member_accepted",
          resourceType: "space_member",
          resourceId: member.id,
          traceId,
          payload: { space_id: space.id },
        },
      });
      return {
        spaceId: space.id,
        userId: invitee.id,
        workspaceId: space.workspaceId,
        region: workspaceRow.region,
      };
    });
    const sessionId = await identity.createSession(accepted.userId, accepted.workspaceId, accepted.region);
    return reply.send({ spaceId: accepted.spaceId, sessionId, trace_id: traceId });
  });

  fastify.post<{ Params: { id: string } }>("/:id/resources", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const { session, space } = await requireSpaceManager(request, request.params.id);
    const body = shareSpaceResourceSchema.parse(request.body);
    let resourceMatterId: string | undefined;
    if (body.resourceType === "matter") {
      const [sourceMatter] = await db.select({ id: matter.id }).from(matter).where(and(
        eq(matter.id, body.resourceId),
        eq(matter.workspaceId, session.workspaceId),
        isNull(matter.deletedAt),
      ));
      if (!sourceMatter) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
      resourceMatterId = sourceMatter.id;
      const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "manage", resource: { type: "matter", id: body.resourceId, workspaceId: session.workspaceId } });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    } else if (body.resourceType === "document") {
      const [sourceDocument] = await db.select().from(document).where(and(
        eq(document.id, body.resourceId),
        eq(document.workspaceId, session.workspaceId),
        isNull(document.deletedAt),
      ));
      if (!sourceDocument) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
      resourceMatterId = sourceDocument.matterId;
      const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "manage", resource: { type: "matter", id: resourceMatterId, workspaceId: session.workspaceId } });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Document not found", 404, traceId);
    } else if (body.resourceType === "thread") {
      // Threads are private to their owner until shared into a Space.
      const [sourceThread] = await db.select().from(thread).where(and(
        eq(thread.id, body.resourceId),
        eq(thread.workspaceId, session.workspaceId),
        eq(thread.userId, session.userId),
      ));
      if (!sourceThread) throw new AppError(ErrorCode.NOT_FOUND, "Thread not found", 404, traceId);
      resourceMatterId = sourceThread.matterId ?? undefined;
      await db.update(thread).set({ visibility: "shared", updatedAt: new Date() }).where(eq(thread.id, body.resourceId));
    } else if (body.resourceType === "review_table") {
      const [sourceTable] = await db.select().from(reviewTable).where(and(
        eq(reviewTable.id, body.resourceId),
        eq(reviewTable.workspaceId, session.workspaceId),
      ));
      if (!sourceTable) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
      resourceMatterId = sourceTable.matterId ?? undefined;
      const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "write", resource: { type: "matter", id: body.resourceId, workspaceId: session.workspaceId } });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Review table not found", 404, traceId);
    }

    // Personal resources (thread/table with no matter) can be shared without a
    // matter association; matter-bound resources still need a matter.
    if (!resourceMatterId && (body.resourceType === "matter" || body.resourceType === "document")) {
      throw new AppError(ErrorCode.NOT_FOUND, "Resource not found", 404, traceId);
    }
    if (space.matterId && resourceMatterId && space.matterId !== resourceMatterId) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "The resource must belong to this Space's matter", 400, traceId);
    }

    const result = await db.transaction(async (tx) => {
      const [resource] = await tx.insert(sharedSpaceResource).values({
        spaceId: space.id,
        workspaceId: session.workspaceId,
        resourceType: body.resourceType,
        resourceId: body.resourceId,
        level: body.level,
        status: "pending",
        sharedBy: session.userId,
      }).returning();
      const [approvalRow] = await tx.insert(sharedSpaceApproval).values({
        spaceId: space.id,
        workspaceId: session.workspaceId,
        action: "share_resource",
        payload: {
          resourceRecordId: resource.id,
          resourceId: body.resourceId,
          resourceType: body.resourceType,
          level: body.level,
        },
        status: "pending",
        requestedBy: session.userId,
      }).returning();
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "space.resource_shared",
          resourceType: "shared_resource",
          resourceId: resource.id,
          traceId,
          payload: { space_id: space.id, resource_type: body.resourceType, resource_id: body.resourceId, status: "pending" },
        },
      });
      return { resource, approval: approvalRow };
    });
    return reply.status(201).send({ ...result, trace_id: traceId });
  });

  fastify.post<{ Params: { id: string }; Body: { approvalId: string; decision: "approved" | "rejected"; reason?: string } }>("/:id/approvals", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const { session, space } = await requireSpaceManager(request, request.params.id);
    const body = decideSpaceApprovalSchema.parse(request.body);
    const [approvalRow] = await db.select().from(sharedSpaceApproval).where(and(
      eq(sharedSpaceApproval.id, body.approvalId),
      eq(sharedSpaceApproval.spaceId, space.id),
      eq(sharedSpaceApproval.status, "pending"),
    ));
    if (!approvalRow) throw new AppError(ErrorCode.NOT_FOUND, "Approval not found", 404, traceId);
    if (approvalRow.requestedBy === session.userId) {
      throw new AppError(ErrorCode.FORBIDDEN, "A different Space manager must decide this approval", 403, traceId);
    }
    const decided = await db.transaction(async (tx) => {
      const decidedAt = new Date();
      const [claimed] = await tx.update(sharedSpaceApproval).set({
        status: body.decision,
        decidedBy: session.userId,
        reason: body.reason,
        decidedAt,
        updatedAt: decidedAt,
      }).where(and(
        eq(sharedSpaceApproval.id, approvalRow.id),
        eq(sharedSpaceApproval.status, "pending"),
      )).returning();
      if (!claimed) throw new AppError(ErrorCode.CONFLICT, "Approval has already been decided", 409, traceId);

      if (approvalRow.action === "share_resource") {
        const payload = approvalRow.payload as { resourceRecordId?: string };
        if (!payload.resourceRecordId) throw new AppError(ErrorCode.INTERNAL_ERROR, "Approval payload is invalid", 500, traceId);
        const [resource] = await tx.update(sharedSpaceResource).set({
          status: body.decision === "approved" ? "approved" : "revoked",
          approvedBy: body.decision === "approved" ? session.userId : null,
          approvedAt: body.decision === "approved" ? decidedAt : null,
          revokedAt: body.decision === "rejected" ? decidedAt : null,
          updatedAt: decidedAt,
        }).where(and(
          eq(sharedSpaceResource.id, payload.resourceRecordId),
          eq(sharedSpaceResource.spaceId, space.id),
          eq(sharedSpaceResource.status, "pending"),
        )).returning({ id: sharedSpaceResource.id });
        if (!resource) throw new AppError(ErrorCode.CONFLICT, "Shared resource is no longer awaiting approval", 409, traceId);
      } else if (approvalRow.action === "invite_member" && body.decision === "rejected") {
        const payload = approvalRow.payload as { memberId?: string };
        if (!payload.memberId) throw new AppError(ErrorCode.INTERNAL_ERROR, "Approval payload is invalid", 500, traceId);
        await tx.update(sharedSpaceMember).set({
          status: "revoked",
          inviteTokenHash: null,
          inviteExpiresAt: null,
          revokedAt: decidedAt,
          updatedAt: decidedAt,
        }).where(and(
          eq(sharedSpaceMember.id, payload.memberId),
          eq(sharedSpaceMember.spaceId, space.id),
          eq(sharedSpaceMember.status, "invited"),
        ));
      } else if (approvalRow.action !== "invite_member") {
        throw new AppError(ErrorCode.VALIDATION_ERROR, "Unsupported approval action", 400, traceId);
      }

      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: body.decision === "approved" ? "space.approval_approved" : "space.approval_rejected",
          resourceType: "space_approval",
          resourceId: approvalRow.id,
          traceId,
          payload: { space_id: space.id, reason: body.reason, requested_by: approvalRow.requestedBy },
        },
      });
      return claimed;
    });
    return reply.send({ approval: decided, trace_id: traceId });
  });

  fastify.post<{ Params: { id: string }; Body: { resourceId: string } }>("/:id/resources/revoke", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const { session, space } = await requireSpaceManager(request, request.params.id);
    const body = revokeSpaceResourceSchema.parse(request.body);
    const [resource] = await db.select().from(sharedSpaceResource).where(and(
      eq(sharedSpaceResource.spaceId, space.id),
      eq(sharedSpaceResource.workspaceId, session.workspaceId),
      eq(sharedSpaceResource.id, body.resourceId),
    ));
    if (!resource) throw new AppError(ErrorCode.NOT_FOUND, "Shared resource not found", 404, traceId);
    await db.transaction(async (tx) => {
      const now = new Date();
      await tx.update(sharedSpaceResource).set({
        status: "revoked",
        revokedAt: now,
        updatedAt: now,
      }).where(eq(sharedSpaceResource.id, resource.id));
      const pendingApprovals = await tx.select().from(sharedSpaceApproval).where(and(
        eq(sharedSpaceApproval.spaceId, space.id),
        eq(sharedSpaceApproval.action, "share_resource"),
        eq(sharedSpaceApproval.status, "pending"),
      ));
      for (const approvalRow of pendingApprovals) {
        const payload = approvalRow.payload as { resourceRecordId?: string };
        if (payload.resourceRecordId === resource.id) {
          await tx.update(sharedSpaceApproval).set({
            status: "rejected",
            decidedBy: session.userId,
            reason: "Resource revoked",
            decidedAt: now,
            updatedAt: now,
          }).where(eq(sharedSpaceApproval.id, approvalRow.id));
        }
      }
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "space.resource_revoked",
          resourceType: "shared_resource",
          resourceId: resource.id,
          traceId,
          payload: { space_id: space.id, resource_id: resource.resourceId, resource_type: resource.resourceType },
        },
      });
    });
    return reply.send({ ok: true, trace_id: traceId });
  });

  fastify.post<{ Params: { id: string; memberId: string } }>("/:id/members/:memberId/revoke", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const { session, space } = await requireSpaceManager(request, request.params.id);
    const memberId = z.string().uuid().parse(request.params.memberId);
    const [member] = await db.select().from(sharedSpaceMember).where(and(
      eq(sharedSpaceMember.id, memberId),
      eq(sharedSpaceMember.spaceId, space.id),
      eq(sharedSpaceMember.workspaceId, session.workspaceId),
      inArray(sharedSpaceMember.status, ["active", "invited"]),
    ));
    if (!member) throw new AppError(ErrorCode.NOT_FOUND, "Space member not found", 404, traceId);
    if (member.principalUserId === space.ownerUserId) {
      throw new AppError(ErrorCode.CONFLICT, "The Space owner cannot be revoked", 409, traceId);
    }
    await db.transaction(async (tx) => {
      const now = new Date();
      await tx.update(sharedSpaceMember).set({
        status: "revoked",
        inviteTokenHash: null,
        inviteExpiresAt: null,
        revokedAt: now,
        updatedAt: now,
      }).where(and(
        eq(sharedSpaceMember.id, member.id),
        inArray(sharedSpaceMember.status, ["active", "invited"]),
      ));
      const inviteApprovals = await tx.select().from(sharedSpaceApproval).where(and(
        eq(sharedSpaceApproval.spaceId, space.id),
        eq(sharedSpaceApproval.action, "invite_member"),
        eq(sharedSpaceApproval.status, "pending"),
      ));
      for (const approvalRow of inviteApprovals) {
        const payload = approvalRow.payload as { memberId?: string };
        if (payload.memberId === member.id) {
          await tx.update(sharedSpaceApproval).set({
            status: "rejected",
            decidedBy: session.userId,
            reason: "Invitation revoked",
            decidedAt: now,
            updatedAt: now,
          }).where(eq(sharedSpaceApproval.id, approvalRow.id));
        }
      }
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "space.member_revoked",
          resourceType: "space_member",
          resourceId: member.id,
          traceId,
          payload: { space_id: space.id, principal_user_id: member.principalUserId },
        },
      });
    });
    return reply.send({ ok: true, trace_id: traceId });
  });

  // ---- Space Templates (Harvey II: save a Space setup and reuse it) ----

  // GET /spaces/templates — list templates visible to the caller
  fastify.get("/templates", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const rows = await db.select().from(sharedSpaceTemplate).where(and(
      eq(sharedSpaceTemplate.workspaceId, session.workspaceId),
    )).orderBy(asc(sharedSpaceTemplate.createdAt));
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "space_template.listed",
        resourceType: "space_template",
        traceId,
        payload: { count: rows.length },
      },
    });
    return reply.send({ templates: rows, trace_id: traceId });
  });

  // POST /spaces/templates — create a template (optionally from an existing Space)
  fastify.post("/templates", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    if (session.role === "guest") {
      throw new AppError(ErrorCode.FORBIDDEN, "Guests cannot create Space templates", 403, traceId);
    }
    const body = createSpaceTemplateSchema.parse(request.body);

    let config: Record<string, unknown> = body.config ?? {};
    if (body.sourceSpaceId) {
      const source = await requireSpaceMember(request, body.sourceSpaceId);
      if (!source.canManage) {
        throw new AppError(ErrorCode.FORBIDDEN, "Only Space managers can save this Space as a template", 403, traceId);
      }
      const [memberRoles, resourceTypes] = await Promise.all([
        db.select({ role: sharedSpaceMember.role, level: sharedSpaceMember.level }).from(sharedSpaceMember).where(and(
          eq(sharedSpaceMember.spaceId, source.space.id),
          eq(sharedSpaceMember.workspaceId, session.workspaceId),
          eq(sharedSpaceMember.status, "active"),
        )),
        db.select({ resourceType: sharedSpaceResource.resourceType, level: sharedSpaceResource.level }).from(sharedSpaceResource).where(and(
          eq(sharedSpaceResource.spaceId, source.space.id),
          eq(sharedSpaceResource.workspaceId, session.workspaceId),
          eq(sharedSpaceResource.status, "approved"),
        )),
      ]);
      config = {
        memberRoles: memberRoles.map((m) => ({ role: m.role, level: m.level })),
        resourceTypes: resourceTypes.map((r) => ({ resourceType: r.resourceType, level: r.level })),
      };
    }

    const [template] = await db.insert(sharedSpaceTemplate).values({
      workspaceId: session.workspaceId,
      name: body.name,
      description: body.description,
      kind: body.kind,
      config,
      createdBy: session.userId,
    }).returning();
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "space_template.created",
        resourceType: "space_template",
        resourceId: template.id,
        traceId,
        payload: { name: template.name, kind: template.kind, from_space: body.sourceSpaceId ?? null },
      },
    });
    return reply.status(201).send({ template, trace_id: traceId });
  });

  // GET /spaces/templates/:id
  fastify.get<{ Params: { id: string } }>("/templates/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [template] = await db.select().from(sharedSpaceTemplate).where(and(
      eq(sharedSpaceTemplate.id, id),
      eq(sharedSpaceTemplate.workspaceId, session.workspaceId),
    ));
    if (!template) throw new AppError(ErrorCode.NOT_FOUND, "Template not found", 404, traceId);
    return reply.send({ template, trace_id: traceId });
  });

  // POST /spaces/templates/:id/instantiate — create a new Space pre-configured from the template
  fastify.post<{ Params: { id: string } }>("/templates/:id/instantiate", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    if (session.role === "guest") {
      throw new AppError(ErrorCode.FORBIDDEN, "Guests cannot instantiate Spaces from templates", 403, traceId);
    }
    const id = z.string().uuid().parse(request.params.id);
    const body = instantiateSpaceTemplateSchema.parse(request.body);
    const [template] = await db.select().from(sharedSpaceTemplate).where(and(
      eq(sharedSpaceTemplate.id, id),
      eq(sharedSpaceTemplate.workspaceId, session.workspaceId),
    ));
    if (!template) throw new AppError(ErrorCode.NOT_FOUND, "Template not found", 404, traceId);

    if (body.matterId) {
      const allowed = await can({ db, logger, user: { id: session.userId, workspaceId: session.workspaceId }, action: "manage", resource: { type: "matter", id: body.matterId, workspaceId: session.workspaceId } });
      if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    }

    const config = template.config as { memberRoles?: Array<{ role: string; level: string }>; resourceTypes?: Array<{ resourceType: string; level: string }> };
    const space = await db.transaction(async (tx) => {
      const [created] = await tx.insert(sharedSpace).values({
        workspaceId: session.workspaceId,
        matterId: body.matterId,
        name: body.name,
        kind: template.kind,
        ownerUserId: session.userId,
      }).returning();
      await tx.insert(sharedSpaceMember).values({
        spaceId: created.id,
        workspaceId: session.workspaceId,
        principalUserId: session.userId,
        email: "owner",
        name: "Owner",
        role: "owner",
        level: "manage",
        status: "active",
        invitedBy: session.userId,
        acceptedAt: new Date(),
      });
      // Record the template's suggested collaborator roles as pending approvals for the manager to act on.
      for (const role of config.memberRoles ?? []) {
        if (role.role === "owner") continue;
        await tx.insert(sharedSpaceApproval).values({
          spaceId: created.id,
          workspaceId: session.workspaceId,
          action: "invite_member",
          payload: { suggestedRole: role.role, suggestedLevel: role.level },
          status: "pending",
          requestedBy: session.userId,
        });
      }
      await audit({
        db: tx,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: "space_template.instantiated",
          resourceType: "space",
          resourceId: created.id,
          traceId,
          payload: { template_id: template.id, template_name: template.name, name: body.name, matter_id: body.matterId ?? null },
        },
      });
      return created;
    });
    return reply.status(201).send({ space, templateId: template.id, trace_id: traceId });
  });

  // DELETE /spaces/templates/:id
  fastify.delete<{ Params: { id: string } }>("/templates/:id", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const id = z.string().uuid().parse(request.params.id);
    const [template] = await db.select().from(sharedSpaceTemplate).where(and(
      eq(sharedSpaceTemplate.id, id),
      eq(sharedSpaceTemplate.workspaceId, session.workspaceId),
    ));
    if (!template) throw new AppError(ErrorCode.NOT_FOUND, "Template not found", 404, traceId);
    if (template.createdBy !== session.userId && session.role !== "owner" && session.role !== "admin") {
      throw new AppError(ErrorCode.NOT_FOUND, "Template not found", 404, traceId);
    }
    await db.delete(sharedSpaceTemplate).where(and(
      eq(sharedSpaceTemplate.id, id),
      eq(sharedSpaceTemplate.workspaceId, session.workspaceId),
    ));
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "space_template.deleted",
        resourceType: "space_template",
        resourceId: id,
        traceId,
        payload: { name: template.name },
      },
    });
    return reply.send({ ok: true, trace_id: traceId });
  });
};
