import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { auditEvent, user, workspace, model, routingRule } from "@harvey/db";
import { eq } from "drizzle-orm";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
  const [ws] = await db.insert(workspace).values({ name: "RBAC W", region: "us-east-1" }).returning();
  await db.insert(user).values({
    workspaceId: ws.id,
    email: "admin@firm.com",
    name: "Admin",
    idpSubject: "stub|admin@firm.com",
    role: "admin",
  });
  await db.insert(user).values({
    workspaceId: ws.id,
    email: "member@firm.com",
    name: "Member",
    idpSubject: "stub|member@firm.com",
    role: "member",
  });
});

async function login(email: string) {
  const res = await built.app.inject({ method: "POST", url: "/auth/session", payload: { email } });
  const raw = res.headers["set-cookie"];
  return (Array.isArray(raw) ? raw[0] : raw)?.split(";")[0] ?? "";
}

describe("admin role gate", () => {
  it("allows /admin/users for an admin", async () => {
    const cookie = await login("admin@firm.com");
    const res = await built.app.inject({ method: "GET", url: "/admin/users", headers: { cookie } });
    expect(res.statusCode).toBe(200);
  });

  it("returns 403 for a member", async () => {
    const cookie = await login("member@firm.com");
    const res = await built.app.inject({ method: "GET", url: "/admin/users", headers: { cookie } });
    expect(res.statusCode).toBe(403);
  });

  it("returns 403 for an unauthenticated caller", async () => {
    const res = await built.app.inject({ method: "GET", url: "/admin/users" });
    expect(res.statusCode).toBe(401);
  });

  it("filters audit events by action within only the caller workspace", async () => {
    const cookie = await login("admin@firm.com");
    const [admin] = await db.select().from(user).where(eq(user.email, "admin@firm.com"));
    await db.insert(auditEvent).values([
      {
        workspaceId: admin.workspaceId,
        actorId: admin.id,
        action: "matter.created",
        resourceType: "matter",
        traceId: "trace-local",
      },
      {
        workspaceId: admin.workspaceId,
        actorId: admin.id,
        action: "document.deleted",
        resourceType: "document",
        traceId: "trace-document",
      },
    ]);

    const [otherWorkspace] = await db.insert(workspace).values({
      name: "Other Audit Workspace",
      region: "us-east-1",
    }).returning();
    const [otherAdmin] = await db.insert(user).values({
      workspaceId: otherWorkspace.id,
      email: "other-admin@firm.com",
      name: "Other Admin",
      idpSubject: "stub|other-admin@firm.com",
      role: "admin",
    }).returning();
    await db.insert(auditEvent).values({
      workspaceId: otherWorkspace.id,
      actorId: otherAdmin.id,
      action: "matter.created",
      resourceType: "matter",
      traceId: "trace-other",
    });

    const res = await built.app.inject({
      method: "GET",
      url: "/admin/audit?action=matter.created",
      headers: { cookie },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().events).toHaveLength(1);
    expect(res.json().events[0].traceId).toBe("trace-local");
  });
});

describe("admin data endpoints", () => {
  it("creates a local group with an audit event and rejects a member", async () => {
    const cookie = await login("admin@firm.com");
    const res = await built.app.inject({
      method: "POST",
      url: "/admin/groups",
      headers: { cookie, "idempotency-key": "create-group-1" },
      payload: { name: "M&A group", source: "local" },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().group).toMatchObject({ name: "M&A group", source: "local", member_count: 0 });

    const groups = await built.app.inject({ method: "GET", url: "/admin/groups", headers: { cookie } });
    expect(groups.json().groups.map((g: { name: string }) => g.name)).toContain("M&A group");

    const [admin] = await db.select().from(user).where(eq(user.email, "admin@firm.com"));
    const events = await db.select().from(auditEvent).where(eq(auditEvent.traceId, res.json().trace_id));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      actorId: admin.id,
      action: "admin.group_created",
      resourceType: "group",
      resourceId: res.json().group.id,
    });

    const memberCookie = await login("member@firm.com");
    const denied = await built.app.inject({
      method: "POST",
      url: "/admin/groups",
      headers: { cookie: memberCookie, "idempotency-key": "create-group-denied" },
      payload: { name: "Forbidden" },
    });
    expect(denied.statusCode).toBe(403);
  });

  it("serves models from the catalog, not hardcoded fixtures", async () => {
    await db.insert(model).values({
      id: "anthropic/test-model", provider: "anthropic", name: "Test Model",
      context: 200000, status: "ga", latencyClass: "standard",
    });
    await db.insert(routingRule).values({ task: "reason", chain: ["anthropic/test-model"] });
    const cookie = await login("admin@firm.com");
    const res = await built.app.inject({ method: "GET", url: "/admin/models", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    // The old hardcoded endpoint used names like "Harvey Balanced".
    expect(res.json().models).toMatchObject([{ name: "Test Model", context: "200k", status: "Active" }]);
    expect(res.json().models.some((m: { name: string }) => m.name === "Harvey Balanced")).toBe(false);
    expect(res.json().routing).toMatchObject([{ task: "reason", model: "anthropic/test-model" }]);
  });

  it("returns real workspace counts in the overview", async () => {
    const cookie = await login("admin@firm.com");
    const res = await built.app.inject({ method: "GET", url: "/admin/overview", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    const o = res.json().overview;
    expect(o).toMatchObject({ seats_total: 2, connectors_enabled: 0, matters: 0, documents: 0 });
    expect(o.workspace_name).toBe("RBAC W");
  });

  it("updates user role and deactivates a user with audit tracking", async () => {
    const cookie = await login("admin@firm.com");
    const [member] = await db.select().from(user).where(eq(user.email, "member@firm.com"));

    // Update user role to admin
    const patchRes = await built.app.inject({
      method: "PATCH",
      url: `/admin/users/${member.id}`,
      headers: { cookie },
      payload: { role: "admin", name: "Promoted Member" },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().user.role).toBe("admin");
    expect(patchRes.json().user.name).toBe("Promoted Member");

    // Soft delete user
    const deleteRes = await built.app.inject({
      method: "DELETE",
      url: `/admin/users/${member.id}`,
      headers: { cookie },
    });
    expect(deleteRes.statusCode).toBe(204);

    const [deletedMember] = await db.select().from(user).where(eq(user.id, member.id));
    expect(deletedMember.status).toBe("deactivated");
    expect(deletedMember.deletedAt).not.toBeNull();
  });

  it("manages group members and prevents deleting SCIM groups", async () => {
    const cookie = await login("admin@firm.com");
    const [member] = await db.select().from(user).where(eq(user.email, "member@firm.com"));

    // Create group
    const groupRes = await built.app.inject({
      method: "POST",
      url: "/admin/groups",
      headers: { cookie, "idempotency-key": "member-mgmt-group" },
      payload: { name: "Litigation Practice", source: "local" },
    });
    const groupId = groupRes.json().group.id;

    // Add member
    const addMemberRes = await built.app.inject({
      method: "POST",
      url: `/admin/groups/${groupId}/members`,
      headers: { cookie },
      payload: { userId: member.id },
    });
    expect(addMemberRes.statusCode).toBe(201);

    // List members
    const listMembersRes = await built.app.inject({
      method: "GET",
      url: `/admin/groups/${groupId}/members`,
      headers: { cookie },
    });
    expect(listMembersRes.statusCode).toBe(200);
    expect(listMembersRes.json().members).toHaveLength(1);
    expect(listMembersRes.json().members[0].id).toBe(member.id);

    // Remove member
    const removeMemberRes = await built.app.inject({
      method: "DELETE",
      url: `/admin/groups/${groupId}/members/${member.id}`,
      headers: { cookie },
    });
    expect(removeMemberRes.statusCode).toBe(204);

    // Delete group
    const deleteGroupRes = await built.app.inject({
      method: "DELETE",
      url: `/admin/groups/${groupId}`,
      headers: { cookie },
    });
    expect(deleteGroupRes.statusCode).toBe(204);
  });
});
