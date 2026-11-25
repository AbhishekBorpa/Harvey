import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  auditEvent,
  document,
  matter,
  matterAcl,
  user,
  workspace,
  workspaceConfig,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;
let docId: string;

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
    .values({ name: "Retention Workspace", region: "eu-central-1" })
    .returning();
  wsId = ws.id;

  const [alice] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "alice@firm.com",
      name: "Alice Partner",
      idpSubject: "stub|alice@firm.com",
    })
    .returning();

  const [m] = await db
    .insert(matter)
    .values({
      workspaceId: ws.id,
      name: "Litigation Matter",
      client: "Acme Corp",
      number: "2026-LH",
      leadUserId: alice.id,
    })
    .returning();

  await db.insert(matterAcl).values({
    matterId: m.id,
    principalType: "user",
    principalId: alice.id,
    level: "manage",
  });

  const [d] = await db
    .insert(document)
    .values({
      workspaceId: ws.id,
      matterId: m.id,
      name: "Key Evidence.pdf",
      mime: "application/pdf",
      size: 1024,
      hash: "lh-1",
      currentVersion: 1,
      status: "ready",
      documentType: "source",
    })
    .returning();
  docId = d.id;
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

describe("Retention & Litigation Hold Enforcement (DELETE /documents/:id)", () => {
  it("blocks deletion with 409 and audit event when litigation_hold is active, then allows deletion once lifted", async () => {
    const { cookie } = await login("alice@firm.com");

    await db.insert(workspaceConfig).values({
      workspaceId: wsId,
      dataRetention: { litigation_hold: "true", retention_days: "365" },
    });

    const blockedRes = await built.app.inject({
      method: "DELETE",
      url: `/documents/${docId}`,
      headers: { cookie },
    });
    expect(blockedRes.statusCode).toBe(409);

    const blockedAudits = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "document.delete_blocked"));
    expect(blockedAudits).toHaveLength(1);
    expect(blockedAudits[0].payload).toMatchObject({ reason: "litigation_hold" });

    // Lift litigation hold
    await db
      .update(workspaceConfig)
      .set({ dataRetention: { litigation_hold: "false" } })
      .where(eq(workspaceConfig.workspaceId, wsId));

    const deletedRes = await built.app.inject({
      method: "DELETE",
      url: `/documents/${docId}`,
      headers: { cookie },
    });
    expect(deletedRes.statusCode).toBe(200);
  });
});
