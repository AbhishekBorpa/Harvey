import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  auditEvent,
  clientMatter,
  clientMatterWall,
  document,
  matter,
  matterAcl,
  user,
  workspace,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;
let adminId: string;
let memberId: string;
let matterId: string;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  if (built) await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
  const [ws] = await db.insert(workspace).values({ name: "CM Workspace", region: "eu-central-1" }).returning();
  wsId = ws.id;
  const [admin] = await db.insert(user).values({ workspaceId: wsId, email: "cm-admin@firm.com", name: "Admin", role: "admin", idpSubject: "stub|cm-admin@firm.com" }).returning();
  adminId = admin.id;
  const [member] = await db.insert(user).values({ workspaceId: wsId, email: "cm-member@firm.com", name: "Member", idpSubject: "stub|cm-member@firm.com" }).returning();
  memberId = member.id;
  const [m] = await db.insert(matter).values({ workspaceId: wsId, name: "Shared Vault", client: "Client Co", number: "CM-1" }).returning();
  matterId = m.id;
  await db.insert(matterAcl).values({ matterId, principalType: "user", principalId: adminId, level: "manage" });
  await db.insert(matterAcl).values({ matterId, principalType: "user", principalId: memberId, level: "manage" });
});

async function login(email: string) {
  const res = await built.app.inject({ method: "POST", url: "/auth/session", payload: { email } });
  return res.headers["set-cookie"] as string;
}

async function seedTaggedDocument(): Promise<string> {
  const [cm] = await db.insert(clientMatter).values({
    workspaceId: wsId, client: "Walled Client", name: "Project X", number: "PX-1", source: "imange",
  }).returning();
  const [doc] = await db.insert(document).values({
    workspaceId: wsId, matterId, clientMatterId: cm.id, name: "privileged.pdf", mime: "application/pdf",
    size: 100, hash: "cm-hash", currentVersion: 1, status: "ready",
  }).returning();
  return cm.id;
}

describe("document-level client matter ethical walls", () => {
  it("hides walled documents from the walled user in lists, detail, retrieval, and counts", async () => {
    const adminCookie = await login("cm-admin@firm.com");
    const memberCookie = await login("cm-member@firm.com");
    const cmId = await seedTaggedDocument();

    const [doc] = await db.select().from(document).where(eq(document.clientMatterId, cmId));

    // Baseline: member can see it before the wall
    const before = await built.app.inject({ method: "GET", url: `/documents/${doc.id}`, headers: { cookie: memberCookie } });
    expect(before.statusCode).toBe(200);

    // Admin places an ethical wall on the client matter for the member
    const wallRes = await built.app.inject({
      method: "POST",
      url: `/client-matters/${cmId}/walls`,
      headers: { cookie: adminCookie },
      payload: { principal_type: "user", principal_id: memberId, reason: "Conflict — walled from Project X" },
    });
    expect(wallRes.statusCode).toBe(201);

    // Detail: 404, not 403 — no existence leak
    const after = await built.app.inject({ method: "GET", url: `/documents/${doc.id}`, headers: { cookie: memberCookie } });
    expect(after.statusCode).toBe(404);

    // List: document absent from the member's list, present for the admin
    const memberList = await built.app.inject({ method: "GET", url: "/documents", headers: { cookie: memberCookie } });
    expect(memberList.json().documents.some((d: { id: string }) => d.id === doc.id)).toBe(false);
    const adminList = await built.app.inject({ method: "GET", url: "/documents", headers: { cookie: adminCookie } });
    expect(adminList.json().documents.some((d: { id: string }) => d.id === doc.id)).toBe(true);

    // Retrieval: excluded from the permitted set, so no citation can point at it
    const retrieval = await built.app.inject({
      method: "POST",
      url: "/retrieval",
      headers: { cookie: memberCookie },
      payload: { query: "privileged", matter_id: matterId },
    });
    expect(retrieval.statusCode).toBe(200);
    const serialized = JSON.stringify(retrieval.json());
    expect(serialized).not.toContain(doc.id);

    // Audit records the wall placement
    const audits = await db.select().from(auditEvent)
      .where(and(eq(auditEvent.resourceType, "client_matter_wall"), eq(auditEvent.action, "client_matter.wall_added")));
    expect(audits.length).toBeGreaterThanOrEqual(1);
  });

  it("allows the wall to be removed, restoring access", async () => {
    const adminCookie = await login("cm-admin@firm.com");
    const memberCookie = await login("cm-member@firm.com");
    const cmId = await seedTaggedDocument();
    const [doc] = await db.select().from(document).where(eq(document.clientMatterId, cmId));

    const wallRes = await built.app.inject({
      method: "POST",
      url: `/client-matters/${cmId}/walls`,
      headers: { cookie: adminCookie },
      payload: { principal_type: "user", principal_id: memberId, reason: "Conflict" },
    });
    const wallId = wallRes.json().wall.id;
    expect((await built.app.inject({ method: "GET", url: `/documents/${doc.id}`, headers: { cookie: memberCookie } })).statusCode).toBe(404);

    const removed = await built.app.inject({
      method: "DELETE",
      url: `/client-matters/${cmId}/walls/${wallId}`,
      headers: { cookie: adminCookie },
    });
    expect(removed.statusCode).toBe(200);
    expect((await built.app.inject({ method: "GET", url: `/documents/${doc.id}`, headers: { cookie: memberCookie } })).statusCode).toBe(200);
  });

  it("denies non-admins from managing client matters with 403", async () => {
    const memberCookie = await login("cm-member@firm.com");
    const list = await built.app.inject({ method: "GET", url: "/client-matters", headers: { cookie: memberCookie } });
    expect(list.statusCode).toBe(403);
    const create = await built.app.inject({
      method: "POST",
      url: "/client-matters",
      headers: { cookie: memberCookie },
      payload: { client: "C", name: "N" },
    });
    expect(create.statusCode).toBe(403);
  });

  it("does not expose client matters or walls across workspaces", async () => {
    const adminCookie = await login("cm-admin@firm.com");
    const cmId = await seedTaggedDocument();
    const [otherWs] = await db.insert(workspace).values({ name: "Other", region: "us-east-1" }).returning();
    const [outsider] = await db.insert(user).values({ workspaceId: otherWs.id, email: "cm-outsider@other.com", name: "Outsider", role: "admin", idpSubject: "stub|cm-outsider@other.com" }).returning();
    const outsiderCookie = await login(outsider.email);

    const list = await built.app.inject({ method: "GET", url: "/client-matters", headers: { cookie: outsiderCookie } });
    expect(list.json().client_matters.some((cm: { id: string }) => cm.id === cmId)).toBe(false);
    const detail = await built.app.inject({ method: "GET", url: `/client-matters/${cmId}`, headers: { cookie: outsiderCookie } });
    expect(detail.statusCode).toBe(404);
    const addWall = await built.app.inject({
      method: "POST",
      url: `/client-matters/${cmId}/walls`,
      headers: { cookie: outsiderCookie },
      payload: { principal_type: "user", principal_id: outsider.id, reason: "x" },
    });
    expect(addWall.statusCode).toBe(404);
    expect(adminCookie).toBeTruthy();
  });
});
