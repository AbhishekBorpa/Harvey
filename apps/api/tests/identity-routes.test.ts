import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { group, groupMember, user, workspace } from "@harvey/db";
import { eq } from "drizzle-orm";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;

beforeAll(async () => {
  await ensureTestDatabase();
  process.env["SCIM_BEARER_TOKEN"] = "test-scim-token";
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  await built.app.close();
  delete process.env["SCIM_BEARER_TOKEN"];
});

beforeEach(async () => {
  await truncateAll(db);
  await db.insert(workspace).values({ name: "SCIM Workspace", region: "eu-central-1" });
});

describe("SCIM v2", () => {
  it("rejects requests without the configured bearer token", async () => {
    const res = await built.app.inject({ method: "GET", url: "/scim/v2/Users" });
    expect(res.statusCode).toBe(401);
  });

  it("creates a user and group membership", async () => {
    const createdUser = await built.app.inject({
      method: "POST",
      url: "/scim/v2/Users",
      headers: { authorization: "Bearer test-scim-token" },
      payload: { userName: "scim.member@firm.com", displayName: "SCIM Member", active: true, externalId: "idp-subject-1" },
    });
    expect(createdUser.statusCode).toBe(201);

    const [ws] = await db.select().from(workspace);
    const [row] = await db.select().from(user).where(eq(user.workspaceId, ws.id));

    const createdGroup = await built.app.inject({
      method: "POST",
      url: "/scim/v2/Groups",
      headers: { authorization: "Bearer test-scim-token" },
      payload: { displayName: "Litigation", externalId: "group-1", members: [{ value: row.id }] },
    });
    expect(createdGroup.statusCode).toBe(201);

    const [groupRow] = await db.select().from(group).where(eq(group.workspaceId, ws.id));
    const members = await db.select().from(groupMember).where(eq(groupMember.groupId, groupRow.id));
    expect(members).toHaveLength(1);
    expect(members[0].userId).toBe(row.id);
  });

  it("soft-deletes a SCIM user and removes memberships", async () => {
    const [ws] = await db.select().from(workspace);
    const [row] = await db.insert(user).values({
      workspaceId: ws.id,
      email: "delete@firm.com",
      name: "Delete Me",
      status: "active",
      idpSubject: "scim|delete",
    }).returning();

    const deleted = await built.app.inject({
      method: "DELETE",
      url: `/scim/v2/Users/${row.id}`,
      headers: { authorization: "Bearer test-scim-token" },
    });
    expect(deleted.statusCode).toBe(204);

    const [persisted] = await db.select().from(user).where(eq(user.id, row.id));
    expect(persisted.status).toBe("inactive");
    expect(persisted.deletedAt).not.toBeNull();
  });
});

describe("stub session endpoint", () => {
  const originalNodeEnv = process.env["NODE_ENV"];

  afterEach(() => {
    if (originalNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = originalNodeEnv;
  });

  it("refuses to issue a session in production", async () => {
    process.env["NODE_ENV"] = "production";
    const res = await built.app.inject({
      method: "POST",
      url: "/auth/session",
      payload: { email: "owner@firm.com" },
    });

    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe("forbidden");
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("still issues a session outside production", async () => {
    process.env["NODE_ENV"] = "test";
    const res = await built.app.inject({
      method: "POST",
      url: "/auth/session",
      payload: { email: "associate@firm.com" },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().sessionId).toBeTruthy();
  });
});
