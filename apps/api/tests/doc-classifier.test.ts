import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  auditEvent,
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
let matterAId: string;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  await built?.app.close();
});

beforeEach(async () => {
  await truncateAll(db);

  const [ws] = await db
    .insert(workspace)
    .values({ name: "Classifier Workspace", region: "eu-central-1" })
    .returning();

  const [alice] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "alice@firm.com",
      name: "Alice Partner",
      idpSubject: "stub|alice@firm.com",
    })
    .returning();

  const [bob] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "bob@firm.com",
      name: "Bob Associate",
      idpSubject: "stub|bob@firm.com",
    })
    .returning();

  const [m] = await db
    .insert(matter)
    .values({
      workspaceId: ws.id,
      name: "Data Room Alpha",
      client: "Acme",
      number: "2026-DC",
      leadUserId: alice.id,
    })
    .returning();
  matterAId = m.id;

  await db.insert(matterAcl).values({
    matterId: m.id,
    principalType: "user",
    principalId: alice.id,
    level: "manage",
  });

  await db.insert(document).values([
    {
      workspaceId: ws.id,
      matterId: m.id,
      name: "Master Services Agreement.pdf",
      mime: "application/pdf",
      size: 512,
      hash: "dc-1",
      currentVersion: 1,
      status: "ready",
      documentType: "source",
    },
    {
      workspaceId: ws.id,
      matterId: m.id,
      name: "Board Resolution 2026.pdf",
      mime: "application/pdf",
      size: 512,
      hash: "dc-2",
      currentVersion: 1,
      status: "ready",
      documentType: "source",
    },
    {
      workspaceId: ws.id,
      matterId: m.id,
      name: "Motion to Dismiss.pdf",
      mime: "application/pdf",
      size: 512,
      hash: "dc-3",
      currentVersion: 1,
      status: "ready",
      documentType: "source",
    },
  ]);

  void bob;
});

async function login(email: string) {
  const res = await built.app.inject({
    method: "POST",
    url: "/auth/session",
    payload: { email },
  });
  const raw = res.headers["set-cookie"];
  const cookie = (Array.isArray(raw) ? raw[0] : raw)?.split(";")[0] ?? "";
  return { res, cookie };
}

describe("Vault AI Folder Classification (POST /matters/:id/documents/classify)", () => {
  it("classifies permitted matter documents into legal folders and writes audit event", async () => {
    const { cookie } = await login("alice@firm.com");

    const res = await built.app.inject({
      method: "POST",
      url: `/matters/${matterAId}/documents/classify`,
      headers: { cookie, "idempotency-key": "classify-1" },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.folders).toHaveLength(3);
    const folderNames = body.folders.map((f: { name: string }) => f.name);
    expect(folderNames).toContain("Agreements & Contracts");
    expect(folderNames).toContain("Corporate & Governance");
    expect(folderNames).toContain("Litigation & Disputes");

    const audits = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "matter.documents_classified"));
    expect(audits).toHaveLength(1);
  });

  it("returns 404 when unauthorized user calls classify", async () => {
    const { cookie: bobCookie } = await login("bob@firm.com");
    const res = await built.app.inject({
      method: "POST",
      url: `/matters/${matterAId}/documents/classify`,
      headers: { cookie: bobCookie, "idempotency-key": "classify-unauth" },
    });
    expect(res.statusCode).toBe(404);
  });
});
