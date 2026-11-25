import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  auditEvent,
  chunk,
  document,
  documentVersion,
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
    .values({ name: "Fact Graph Workspace", region: "eu-central-1" })
    .returning();

  const [alice] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "alice@firm.com",
      name: "Alice Associate",
      idpSubject: "stub|alice@firm.com",
    })
    .returning();

  const [bob] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "bob@firm.com",
      name: "Bob Partner",
      idpSubject: "stub|bob@firm.com",
    })
    .returning();

  const [matterA] = await db
    .insert(matter)
    .values({
      workspaceId: ws.id,
      name: "Dispute Alpha",
      client: "Alpha Corp",
      number: "2026-FG",
      leadUserId: alice.id,
    })
    .returning();
  matterAId = matterA.id;

  await db.insert(matterAcl).values({
    matterId: matterA.id,
    principalType: "user",
    principalId: alice.id,
    level: "manage",
  });

  const [doc1] = await db
    .insert(document)
    .values({
      workspaceId: ws.id,
      matterId: matterA.id,
      name: "Notice of Breach.pdf",
      mime: "application/pdf",
      size: 512,
      hash: "fg-1",
      currentVersion: 1,
      status: "ready",
      documentType: "source",
    })
    .returning();

  const [doc2] = await db
    .insert(document)
    .values({
      workspaceId: ws.id,
      matterId: matterA.id,
      name: "Vendor Response Letter.pdf",
      mime: "application/pdf",
      size: 512,
      hash: "fg-2",
      currentVersion: 1,
      status: "ready",
      documentType: "source",
    })
    .returning();

  await db.insert(documentVersion).values([
    {
      documentId: doc1.id,
      version: 1,
      storageKey: "uploads/fg1.pdf",
      extractedText: "Notice",
      pageCount: 1,
      createdBy: alice.id,
    },
    {
      documentId: doc2.id,
      version: 1,
      storageKey: "uploads/fg2.pdf",
      extractedText: "Response",
      pageCount: 1,
      createdBy: alice.id,
    },
  ]);

  await db.insert(chunk).values([
    {
      documentId: doc1.id,
      version: 1,
      page: 1,
      ord: 1,
      text: "On March 15, 2024, Alpha Corp delivered notice of termination and claimed $5,000,000 in damages for late delivery.",
    },
    {
      documentId: doc2.id,
      version: 1,
      page: 2,
      ord: 1,
      text: "Seller contends that delivery was completed on April 2, 2024 and total liability is capped at $2,000,000.",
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

describe("Harvey Fact Graph (/matters/:id/facts)", () => {
  it("extracts chronology facts, flags cross-document conflicts, resolves a conflict, and writes audit events", async () => {
    const { cookie } = await login("alice@firm.com");

    const extractRes = await built.app.inject({
      method: "POST",
      url: `/matters/${matterAId}/facts/extract`,
      headers: { cookie, "idempotency-key": "fg-extract-1" },
      payload: {},
    });
    expect(extractRes.statusCode).toBe(200);
    const extracted = extractRes.json();
    expect(extracted.facts).toHaveLength(2);
    expect(extracted.summary.conflicts).toBe(2);
    expect(extracted.facts[0].sortDate).toBe("2024-03-15");
    expect(extracted.facts[1].sortDate).toBe("2024-04-02");

    const listRes = await built.app.inject({
      method: "GET",
      url: `/matters/${matterAId}/facts`,
      headers: { cookie },
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().facts).toHaveLength(2);

    const firstFactId = extracted.facts[0].id as string;
    const patchRes = await built.app.inject({
      method: "PATCH",
      url: `/matters/${matterAId}/facts/${firstFactId}`,
      headers: { cookie },
      payload: { conflictStatus: "resolved", conflictNote: "Verified against signed shipping receipt." },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().fact.conflictStatus).toBe("resolved");

    const extractAudit = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "matter.facts_extracted"));
    expect(extractAudit).toHaveLength(1);
  });

  it("enforces matter permissions (returns 404 for unauthorized user)", async () => {
    const { cookie: bobCookie } = await login("bob@firm.com");

    const res = await built.app.inject({
      method: "GET",
      url: `/matters/${matterAId}/facts`,
      headers: { cookie: bobCookie },
    });
    expect(res.statusCode).toBe(404);
  });
});
