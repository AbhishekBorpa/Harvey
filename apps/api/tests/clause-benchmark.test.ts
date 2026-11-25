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
    .values({ name: "Clause Benchmark Workspace", region: "eu-central-1" })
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

  const [m] = await db
    .insert(matter)
    .values({
      workspaceId: ws.id,
      name: "Vendor Portfolio",
      client: "Acme Corp",
      number: "2026-CB",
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

  const [doc1, doc2, doc3] = await db
    .insert(document)
    .values([
      {
        workspaceId: ws.id,
        matterId: m.id,
        name: "Vendor A MSA.pdf",
        mime: "application/pdf",
        size: 512,
        hash: "cb-1",
        currentVersion: 1,
        status: "ready",
        documentType: "source",
      },
      {
        workspaceId: ws.id,
        matterId: m.id,
        name: "Vendor B MSA.pdf",
        mime: "application/pdf",
        size: 512,
        hash: "cb-2",
        currentVersion: 1,
        status: "ready",
        documentType: "source",
      },
      {
        workspaceId: ws.id,
        matterId: m.id,
        name: "Vendor C MSA.pdf",
        mime: "application/pdf",
        size: 512,
        hash: "cb-3",
        currentVersion: 1,
        status: "ready",
        documentType: "source",
      },
    ])
    .returning();

  await db.insert(documentVersion).values([
    { documentId: doc1!.id, version: 1, storageKey: "u/1", extractedText: "1", pageCount: 1, createdBy: alice.id },
    { documentId: doc2!.id, version: 1, storageKey: "u/2", extractedText: "2", pageCount: 1, createdBy: alice.id },
    { documentId: doc3!.id, version: 1, storageKey: "u/3", extractedText: "3", pageCount: 1, createdBy: alice.id },
  ]);

  await db.insert(chunk).values([
    {
      documentId: doc1!.id,
      version: 1,
      page: 1,
      ord: 1,
      text: "Governing Law: This Agreement is governed by Delaware law. Limitation of Liability: aggregate liability shall not exceed $1,000,000.",
    },
    {
      documentId: doc2!.id,
      version: 1,
      page: 2,
      ord: 1,
      text: "Governing Law: This Agreement is governed by Delaware law. Limitation of Liability: aggregate liability shall not exceed $1,000,000.",
    },
    {
      documentId: doc3!.id,
      version: 1,
      page: 3,
      ord: 1,
      text: "Governing Law: This Agreement is governed by New York law. Limitation of Liability: Seller has unlimited liability.",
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

describe("Clause-Level Portfolio Benchmarking (GET /matters/:id/clauses)", () => {
  it("extracts clause matrix, flags outliers (uncapped liability & non-dominant governing law), and writes audit", async () => {
    const { cookie } = await login("alice@firm.com");

    const res = await built.app.inject({
      method: "GET",
      url: `/matters/${matterAId}/clauses`,
      headers: { cookie },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    const govLaw = body.categories.find((c: { category: string }) => c.category === "Governing Law");
    expect(govLaw).toMatchObject({
      coverageCount: 3,
      totalDocuments: 3,
      outlierCount: 1,
      dominantValue: "Delaware",
    });

    const nyMatch = body.matches.find(
      (m: { documentName: string; category: string }) =>
        m.documentName === "Vendor C MSA.pdf" && m.category === "Governing Law",
    );
    expect(nyMatch).toMatchObject({
      normalizedValue: "New York",
      isOutlier: true,
    });

    const uncappedMatch = body.matches.find(
      (m: { documentName: string; category: string }) =>
        m.documentName === "Vendor C MSA.pdf" && m.category === "Limitation of Liability",
    );
    expect(uncappedMatch).toMatchObject({
      normalizedValue: "Uncapped",
      isOutlier: true,
    });

    const audits = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "matter.clauses_benchmarked"));
    expect(audits).toHaveLength(1);
  });

  it("returns 404 when unauthorized user accesses matter clauses", async () => {
    const { cookie: bobCookie } = await login("bob@firm.com");

    const res = await built.app.inject({
      method: "GET",
      url: `/matters/${matterAId}/clauses`,
      headers: { cookie: bobCookie },
    });
    expect(res.statusCode).toBe(404);
  });
});
