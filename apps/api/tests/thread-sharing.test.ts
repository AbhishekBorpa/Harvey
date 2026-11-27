import crypto from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  auditEvent, matter, matterAcl, sharedSpace, sharedSpaceMember, sharedSpaceResource, thread, user, workspace,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;
let ownerId: string;
let managerId: string;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  if (built) await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
  const [ws] = await db.insert(workspace).values({ name: "Sharing Workspace", region: "eu-central-1" }).returning();
  wsId = ws.id;
  const [owner] = await db.insert(user).values({ workspaceId: wsId, email: "share-owner@firm.com", name: "Owner", role: "owner", idpSubject: "stub|share-owner@firm.com" }).returning();
  ownerId = owner.id;
  const [manager] = await db.insert(user).values({ workspaceId: wsId, email: "share-manager@firm.com", name: "Manager", idpSubject: "stub|share-manager@firm.com" }).returning();
  managerId = manager.id;
  const [m] = await db.insert(matter).values({ workspaceId: wsId, name: "Matter", client: "Client", number: "S-1" }).returning();
  await db.insert(matterAcl).values({ matterId: m.id, principalType: "user", principalId: ownerId, level: "manage" });
});

async function login(email: string) {
  const res = await built.app.inject({ method: "POST", url: "/auth/session", payload: { email } });
  return res.headers["set-cookie"] as string;
}

async function seedThread(cookie: string) {
  const res = await built.app.inject({
    method: "POST", url: "/threads", headers: { cookie, "idempotency-key": crypto.randomUUID() },
    payload: { title: "Privileged analysis" },
  });
  return res.json().thread.id as string;
}

describe("Thread visibility and Space sharing", () => {
  it("new threads are private by default and can be marked shared with audit", async () => {
    const cookie = await login("share-owner@firm.com");
    const threadId = await seedThread(cookie);
    const [row] = await db.select().from(thread).where(eq(thread.id, threadId));
    expect(row.visibility).toBe("private");

    const res = await built.app.inject({
      method: "PATCH", url: `/threads/${threadId}`, headers: { cookie },
      payload: { visibility: "shared" },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().thread.visibility).toBe("shared");
    const audits = await db.select().from(auditEvent).where(eq(auditEvent.resourceId, threadId));
    expect(audits.some((a) => (a.payload as { new_visibility?: string }).new_visibility === "shared")).toBe(true);
  });

  it("shares a thread to a Space via the approval-gated resource flow", async () => {
    const ownerCookie = await login("share-owner@firm.com");
    const managerCookie = await login("share-manager@firm.com");
    const threadId = await seedThread(ownerCookie);

    const [space] = await db.insert(sharedSpace).values({
      workspaceId: wsId, name: "Deal Room", kind: "matter", ownerUserId: ownerId,
    }).returning();
    await db.insert(sharedSpaceMember).values({
      spaceId: space.id, workspaceId: wsId, principalUserId: managerId, email: "share-manager@firm.com",
      role: "admin", level: "manage", status: "active", invitedBy: ownerId, acceptedAt: new Date(),
    });

    const res = await built.app.inject({
      method: "POST", url: `/spaces/${space.id}/resources`,
      headers: { cookie: ownerCookie, "idempotency-key": crypto.randomUUID() },
      payload: { resourceType: "thread", resourceId: threadId, level: "view" },
    });
    expect(res.statusCode).toBe(201);
    const [resource] = await db.select().from(sharedSpaceResource).where(eq(sharedSpaceResource.id, res.json().resource.id));
    expect(resource.resourceType).toBe("thread");
    expect(resource.status).toBe("pending");
    const [t] = await db.select().from(thread).where(eq(thread.id, threadId));
    expect(t.visibility).toBe("shared");
  });

  it("does not allow sharing another user's thread", async () => {
    const ownerCookie = await login("share-owner@firm.com");
    const otherCookie = await login("share-manager@firm.com");
    const threadId = await seedThread(ownerCookie);
    const [space] = await db.insert(sharedSpace).values({
      workspaceId: wsId, name: "Room", kind: "matter", ownerUserId: ownerId,
    }).returning();
    await db.insert(sharedSpaceMember).values({
      spaceId: space.id, workspaceId: wsId, principalUserId: ownerId, email: "share-owner@firm.com",
      role: "owner", level: "manage", status: "active", invitedBy: ownerId, acceptedAt: new Date(),
    });
    // other user is not a Space manager here; requireSpaceManager rejects first
    const res = await built.app.inject({
      method: "POST", url: `/spaces/${space.id}/resources`,
      headers: { cookie: otherCookie, "idempotency-key": crypto.randomUUID() },
      payload: { resourceType: "thread", resourceId: threadId, level: "view" },
    });
    expect([403, 404]).toContain(res.statusCode);
  });
});
