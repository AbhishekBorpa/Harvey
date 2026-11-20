import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { auditEvent, user, workspace } from "@harvey/db";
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
