import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { group, groupMember, user, workspace } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";

export interface ScimRoutesOptions {
  db: DbClient;
}

export const scimRoutes: FastifyPluginAsync<ScimRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  async function requireScim(request: FastifyRequest) {
    const configured = process.env["SCIM_BEARER_TOKEN"];
    const authorization = request.headers.authorization;
    if (!configured || authorization !== `Bearer ${configured}`) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid SCIM bearer token", 401, request.id);
    }
  }

  async function defaultWorkspace() {
    const [ws] = await db.select().from(workspace).orderBy(workspace.createdAt).limit(1);
    return ws ?? null;
  }

  fastify.get("/Users", async (request, reply) => {
    await requireScim(request);
    const ws = await defaultWorkspace();
    if (!ws) return reply.send({ schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"], totalResults: 0, Resources: [] });
    const rows = await db.select().from(user).where(and(eq(user.workspaceId, ws.id), isNull(user.deletedAt)));
    return reply.send({
      schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
      totalResults: rows.length,
      Resources: rows.map((row) => ({
        id: row.id,
        userName: row.email,
        name: { formatted: row.name },
        active: row.status === "active",
        meta: { resourceType: "User", created: row.createdAt.toISOString(), lastModified: row.updatedAt.toISOString() },
      })),
    });
  });

  fastify.post<{ Body: unknown }>("/Users", async (request, reply) => {
    await requireScim(request);
    const traceId = request.id;
    const body = z.object({
      userName: z.string().email(),
      displayName: z.string().optional(),
      active: z.boolean().optional(),
      externalId: z.string().min(1).optional(),
    }).parse(request.body);
    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.INTERNAL_ERROR, "No workspace configured", 500, traceId);
    const [existing] = await db.select().from(user).where(and(
      eq(user.workspaceId, ws.id),
      eq(user.email, body.userName),
    ));
    if (existing) {
      return reply.status(200).send({
        id: existing.id,
        userName: existing.email,
        name: { formatted: existing.name },
        active: existing.status === "active",
        meta: { resourceType: "User", created: existing.createdAt.toISOString(), lastModified: existing.updatedAt.toISOString() },
      });
    }
    const [row] = await db.insert(user).values({
      workspaceId: ws.id,
      email: body.userName,
      name: body.displayName ?? body.userName.split("@")[0],
      status: body.active === false ? "inactive" : "active",
      idpSubject: body.externalId ?? `scim|${body.userName}`,
    }).returning();
    await audit({
      db,
      logger,
      event: { workspaceId: ws.id, action: AuditAction.USER_INVITED, resourceType: "user", resourceId: row.id, traceId, payload: { source: "scim", email: row.email } },
    });
    return reply.status(201).send({
      id: row.id,
      userName: row.email,
      name: { formatted: row.name },
      active: row.status === "active",
      meta: { resourceType: "User", created: row.createdAt.toISOString(), lastModified: row.updatedAt.toISOString() },
    });
  });

  fastify.patch<{ Params: { id: string }; Body: unknown }>("/Users/:id", async (request, reply) => {
    await requireScim(request);
    const body = z.object({
      active: z.boolean().optional(),
      userName: z.string().email().optional(),
      displayName: z.string().optional(),
    }).parse(request.body);
    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.NOT_FOUND, "Workspace not found", 404, request.id);
    const [existing] = await db.select().from(user).where(and(
      eq(user.id, request.params.id),
      eq(user.workspaceId, ws.id),
      isNull(user.deletedAt),
    ));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "User not found", 404, request.id);
    const [updated] = await db.update(user).set({
      ...(body.active !== undefined ? { status: body.active ? "active" : "inactive" } : {}),
      ...(body.userName ? { email: body.userName } : {}),
      ...(body.displayName ? { name: body.displayName } : {}),
      updatedAt: new Date(),
    }).where(eq(user.id, existing.id)).returning();
    await audit({
      db,
      logger,
      event: { workspaceId: ws.id, action: AuditAction.USER_INVITED, resourceType: "user", resourceId: updated.id, traceId: request.id, payload: { source: "scim", operation: "patch" } },
    });
    return reply.send({
      id: updated.id,
      userName: updated.email,
      name: { formatted: updated.name },
      active: updated.status === "active",
      meta: { resourceType: "User", created: updated.createdAt.toISOString(), lastModified: updated.updatedAt.toISOString() },
    });
  });

  fastify.delete<{ Params: { id: string } }>("/Users/:id", async (request, reply) => {
    await requireScim(request);
    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.NOT_FOUND, "Workspace not found", 404, request.id);
    const [existing] = await db.select().from(user).where(and(
      eq(user.id, request.params.id),
      eq(user.workspaceId, ws.id),
      isNull(user.deletedAt),
    ));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "User not found", 404, request.id);
    await db.update(user).set({ deletedAt: new Date(), status: "inactive", updatedAt: new Date() }).where(eq(user.id, existing.id));
    await db.delete(groupMember).where(eq(groupMember.userId, existing.id));
    await audit({
      db,
      logger,
      event: { workspaceId: ws.id, action: AuditAction.USER_INVITED, resourceType: "user", resourceId: existing.id, traceId: request.id, payload: { source: "scim", operation: "delete" } },
    });
    return reply.status(204).send();
  });

  fastify.post<{ Body: unknown }>("/Groups", async (request, reply) => {
    await requireScim(request);
    const body = z.object({ displayName: z.string().min(1), externalId: z.string().optional(), members: z.array(z.object({ value: z.string().uuid() })).optional() }).parse(request.body);
    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.INTERNAL_ERROR, "No workspace configured", 500, request.id);
    const [row] = await db.insert(group).values({
      workspaceId: ws.id,
      name: body.displayName,
      source: "scim",
    }).returning();
    if (body.members?.length) {
      await db.insert(groupMember).values(body.members.map((member) => ({ groupId: row.id, userId: member.value })));
    }
    await audit({
      db,
      logger,
      event: { workspaceId: ws.id, action: AuditAction.GROUP_CREATED, resourceType: "group", resourceId: row.id, traceId: request.id, payload: { source: "scim", externalId: body.externalId } },
    });
    return reply.status(201).send({
      id: row.id,
      displayName: row.name,
      members: body.members ?? [],
      meta: { resourceType: "Group", created: row.createdAt.toISOString(), lastModified: row.createdAt.toISOString() },
    });
  });
};
