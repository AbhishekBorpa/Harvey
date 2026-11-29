import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { group, groupMember, user, workspace } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import { audit, AuditAction } from "@harvey/audit";
import {
  scimUserCreateSchema,
  scimUserPatchSchema,
  scimGroupCreateSchema,
  scimGroupPatchSchema,
} from "./scim.schemas";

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

  fastify.get("/ServiceProviderConfig", async (request, reply) => {
    await requireScim(request);
    return reply.send({
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig"],
      patch: { supported: true },
      bulk: { supported: false, maxOperations: 0, maxPayloadSize: 0 },
      filter: { supported: true, maxResults: 200 },
      changePassword: { supported: false },
      sort: { supported: false },
      etag: { supported: false },
      authenticationSchemes: [{ type: "oauthbearertoken", name: "OAuth Bearer Token", description: "SCIM Bearer Token" }],
    });
  });

  fastify.get("/Schemas", async (request, reply) => {
    await requireScim(request);
    return reply.send({
      schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
      totalResults: 2,
      Resources: [
        { id: "urn:ietf:params:scim:schemas:core:2.0:User", name: "User" },
        { id: "urn:ietf:params:scim:schemas:core:2.0:Group", name: "Group" },
      ],
    });
  });

  fastify.get<{ Querystring: { filter?: string } }>("/Users", async (request, reply) => {
    await requireScim(request);
    const ws = await defaultWorkspace();
    if (!ws) return reply.send({ schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"], totalResults: 0, Resources: [] });
    let rows = await db.select().from(user).where(and(eq(user.workspaceId, ws.id), isNull(user.deletedAt)));
    const eqMatch = /userName\s+eq\s+"([^"]+)"/i.exec(request.query.filter ?? "");
    if (eqMatch?.[1]) {
      const targetEmail = eqMatch[1].toLowerCase();
      rows = rows.filter((r) => r.email.toLowerCase() === targetEmail);
    }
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

  fastify.get<{ Params: { id: string } }>("/Users/:id", async (request, reply) => {
    await requireScim(request);
    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.NOT_FOUND, "User not found", 404, request.id);
    const [row] = await db
      .select()
      .from(user)
      .where(and(eq(user.id, request.params.id), eq(user.workspaceId, ws.id), isNull(user.deletedAt)));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "User not found", 404, request.id);
    return reply.send({
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
      id: row.id,
      userName: row.email,
      name: { formatted: row.name },
      active: row.status === "active",
      meta: { resourceType: "User", created: row.createdAt.toISOString(), lastModified: row.updatedAt.toISOString() },
    });
  });

  fastify.put<{ Params: { id: string }; Body: unknown }>("/Users/:id", async (request, reply) => {
    await requireScim(request);
    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.NOT_FOUND, "User not found", 404, request.id);
    const body = scimUserCreateSchema.parse(request.body);
    const [updated] = await db
      .update(user)
      .set({
        email: body.userName,
        name: body.displayName ?? body.userName.split("@")[0] ?? "User",
        status: body.active === false ? "disabled" : "active",
        updatedAt: new Date(),
      })
      .where(and(eq(user.id, request.params.id), eq(user.workspaceId, ws.id), isNull(user.deletedAt)))
      .returning();
    if (!updated) throw new AppError(ErrorCode.NOT_FOUND, "User not found", 404, request.id);
    return reply.send({
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
      id: updated.id,
      userName: updated.email,
      name: { formatted: updated.name },
      active: updated.status === "active",
      meta: { resourceType: "User", created: updated.createdAt.toISOString(), lastModified: updated.updatedAt.toISOString() },
    });
  });

  fastify.post<{ Body: unknown }>("/Users", async (request, reply) => {
    await requireScim(request);
    const traceId = request.id;
    const body = scimUserCreateSchema.parse(request.body);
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
    const body = scimUserPatchSchema.parse(request.body);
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
    const body = scimGroupCreateSchema.parse(request.body);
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

  fastify.get("/Groups", async (request, reply) => {
    await requireScim(request);
    const ws = await defaultWorkspace();
    if (!ws) return reply.send({ schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"], totalResults: 0, Resources: [] });
    const rows = await db.select().from(group).where(and(eq(group.workspaceId, ws.id), eq(group.source, "scim")));
    const groupIds = rows.map((r) => r.id);
    const members = groupIds.length
      ? await db.select().from(groupMember).where(inArray(groupMember.groupId, groupIds))
      : [];
    const membersByGroup = new Map<string, Array<{ value: string }>>();
    for (const m of members) {
      const list = membersByGroup.get(m.groupId) ?? [];
      list.push({ value: m.userId });
      membersByGroup.set(m.groupId, list);
    }
    return reply.send({
      schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
      totalResults: rows.length,
      Resources: rows.map((g) => ({
        id: g.id,
        displayName: g.name,
        members: membersByGroup.get(g.id) ?? [],
        meta: { resourceType: "Group", created: g.createdAt.toISOString(), lastModified: g.updatedAt.toISOString() },
      })),
    });
  });

  fastify.get<{ Params: { id: string } }>("/Groups/:id", async (request, reply) => {
    await requireScim(request);
    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.NOT_FOUND, "Workspace not found", 404, request.id);
    const [row] = await db.select().from(group).where(and(eq(group.id, request.params.id), eq(group.workspaceId, ws.id)));
    if (!row) throw new AppError(ErrorCode.NOT_FOUND, "Group not found", 404, request.id);
    const members = await db.select().from(groupMember).where(eq(groupMember.groupId, row.id));
    return reply.send({
      id: row.id,
      displayName: row.name,
      members: members.map((m) => ({ value: m.userId })),
      meta: { resourceType: "Group", created: row.createdAt.toISOString(), lastModified: row.updatedAt.toISOString() },
    });
  });

  fastify.patch<{ Params: { id: string }; Body: unknown }>("/Groups/:id", async (request, reply) => {
    await requireScim(request);
    const body = scimGroupPatchSchema.parse(request.body);
    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.NOT_FOUND, "Workspace not found", 404, request.id);
    const [existing] = await db.select().from(group).where(and(eq(group.id, request.params.id), eq(group.workspaceId, ws.id)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Group not found", 404, request.id);

    let updatedName = existing.name;
    if (body.displayName) {
      updatedName = body.displayName;
      await db.update(group).set({ name: updatedName, updatedAt: new Date() }).where(eq(group.id, existing.id));
    }

    if (body.Operations?.length) {
      for (const op of body.Operations) {
        const opType = op.op.toLowerCase();
        if (opType === "add" && Array.isArray(op.value)) {
          for (const item of op.value) {
            if (item?.value) {
              const [exists] = await db.select().from(groupMember).where(and(
                eq(groupMember.groupId, existing.id),
                eq(groupMember.userId, item.value),
              ));
              if (!exists) {
                await db.insert(groupMember).values({ groupId: existing.id, userId: item.value });
              }
            }
          }
        } else if (opType === "remove") {
          if (op.path) {
            const match = op.path.match(/members\[value eq "([^"]+)"\]/i);
            const targetUserId = match ? match[1] : undefined;
            if (targetUserId) {
              await db.delete(groupMember).where(and(
                eq(groupMember.groupId, existing.id),
                eq(groupMember.userId, targetUserId),
              ));
            }
          } else if (Array.isArray(op.value)) {
            for (const item of op.value) {
              if (item?.value) {
                await db.delete(groupMember).where(and(
                  eq(groupMember.groupId, existing.id),
                  eq(groupMember.userId, item.value),
                ));
              }
            }
          }
        }
      }
    }

    const currentMembers = await db.select().from(groupMember).where(eq(groupMember.groupId, existing.id));

    await audit({
      db,
      logger,
      event: {
        workspaceId: ws.id,
        action: AuditAction.GROUP_UPDATED,
        resourceType: "group",
        resourceId: existing.id,
        traceId: request.id,
        payload: { source: "scim", operations_count: body.Operations?.length ?? 0 },
      },
    });

    return reply.send({
      id: existing.id,
      displayName: updatedName,
      members: currentMembers.map((m) => ({ value: m.userId })),
      meta: { resourceType: "Group", created: existing.createdAt.toISOString(), lastModified: new Date().toISOString() },
    });
  });

  fastify.delete<{ Params: { id: string } }>("/Groups/:id", async (request, reply) => {
    await requireScim(request);
    const ws = await defaultWorkspace();
    if (!ws) throw new AppError(ErrorCode.NOT_FOUND, "Workspace not found", 404, request.id);
    const [existing] = await db.select().from(group).where(and(eq(group.id, request.params.id), eq(group.workspaceId, ws.id)));
    if (!existing) throw new AppError(ErrorCode.NOT_FOUND, "Group not found", 404, request.id);

    await db.delete(groupMember).where(eq(groupMember.groupId, existing.id));
    await db.delete(group).where(eq(group.id, existing.id));

    await audit({
      db,
      logger,
      event: {
        workspaceId: ws.id,
        action: AuditAction.GROUP_DELETED,
        resourceType: "group",
        resourceId: existing.id,
        traceId: request.id,
        payload: { source: "scim", name: existing.name },
      },
    });

    return reply.status(204).send();
  });
};
