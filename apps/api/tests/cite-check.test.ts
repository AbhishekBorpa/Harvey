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

let draftId: string;
let allowedDocId: string;
let restrictedDocId: string;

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
    .values({ name: "Cite Check Workspace", region: "eu-central-1" })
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
      name: "Project Alpha",
      client: "Alpha Corp",
      number: "2026-A",
      leadUserId: alice.id,
    })
    .returning();

  const [matterB] = await db
    .insert(matter)
    .values({
      workspaceId: ws.id,
      name: "Project Secret",
      client: "Secret Corp",
      number: "2026-B",
      leadUserId: bob.id,
    })
    .returning();

  await db.insert(matterAcl).values([
    { matterId: matterA.id, principalType: "user", principalId: alice.id, level: "manage" },
    { matterId: matterB.id, principalType: "user", principalId: bob.id, level: "manage" },
  ]);

  const [docA] = await db
    .insert(document)
    .values({
      workspaceId: ws.id,
      matterId: matterA.id,
      name: "Master Supply Agreement.pdf",
      mime: "application/pdf",
      size: 1024,
      hash: "hash-a",
      currentVersion: 1,
      status: "ready",
      documentType: "source",
    })
    .returning();
  allowedDocId = docA.id;

  await db.insert(documentVersion).values({
    documentId: docA.id,
    version: 1,
    storageKey: "uploads/msa.pdf",
    extractedText: "Liability cap text",
    pageCount: 2,
    createdBy: alice.id,
  });

  await db.insert(chunk).values([
    {
      documentId: docA.id,
      version: 1,
      page: 1,
      ord: 1,
      text: "Section 1. Definitions and Scope of Supply.",
    },
    {
      documentId: docA.id,
      version: 1,
      page: 2,
      ord: 2,
      text: "The aggregate liability of Seller shall not exceed five million dollars under this Agreement.",
    },
  ]);

  const [docB] = await db
    .insert(document)
    .values({
      workspaceId: ws.id,
      matterId: matterB.id,
      name: "Secret Acquisition Memo.pdf",
      mime: "application/pdf",
      size: 1024,
      hash: "hash-b",
      currentVersion: 1,
      status: "ready",
      documentType: "source",
    })
    .returning();
  restrictedDocId = docB.id;

  await db.insert(chunk).values({
    documentId: docB.id,
    version: 1,
    page: 1,
    ord: 1,
    text: "Confidential merger price is 100M.",
  });

  const [draft] = await db
    .insert(document)
    .values({
      workspaceId: ws.id,
      matterId: matterA.id,
      name: "Closing Memo Draft",
      mime: "text/plain",
      size: 256,
      hash: "hash-draft",
      currentVersion: 1,
      status: "ready",
      documentType: "draft",
    })
    .returning();
  draftId = draft.id;

  await db.insert(documentVersion).values({
    documentId: draft.id,
    version: 1,
    storageKey: "drafts/closing.txt",
    extractedText:
      'Seller liability is capped: "aggregate liability of Seller shall not exceed five million dollars" [Master Supply Agreement, p. 2]. ' +
      'Incorrect pin cite: "aggregate liability of Seller shall not exceed five million dollars" [Master Supply Agreement, p. 1]. ' +
      "Missing pin cite [Master Supply Agreement]. " +
      "Unauthorized doc [Secret Acquisition Memo, p. 1].",
    pageCount: 1,
    createdBy: alice.id,
  });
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

describe("Harvey Cite Check (POST /drafts/:id/cite-check)", () => {
  it("verifies quotes & pin-cites, flags wrong pages, suggests fixes, and enforces matter permissions", async () => {
    const { cookie } = await login("alice@firm.com");

    const res = await built.app.inject({
      method: "POST",
      url: `/drafts/${draftId}/cite-check`,
      headers: { cookie, "idempotency-key": "cite-check-1" },
      payload: {},
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.summary).toEqual({
      total: 4,
      verified: 1,
      needs_review: 1,
      issue_found: 2,
    });

    expect(body.findings[0]).toMatchObject({
      status: "verified",
      matchedDocument: { id: allowedDocId, page: 2 },
    });
    expect(body.findings[1]).toMatchObject({
      status: "issue_found",
      suggestedFix: {
        label: "Update pin-cite to p. 2",
        replacement: "[Master Supply Agreement.pdf, p. 2]",
      },
    });
    expect(body.findings[2]).toMatchObject({
      status: "needs_review",
      suggestedFix: {
        label: "Add pin-cite p. 1",
      },
    });
    expect(body.findings[3]).toMatchObject({
      status: "issue_found",
      matchedDocument: null,
    });
    expect(JSON.stringify(body)).not.toContain(restrictedDocId);

    const events = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "draft.cite_checked"));
    expect(events).toHaveLength(1);
    expect(events[0].resourceId).toBe(draftId);
  });

  it("returns 404 when a user without matter access calls cite-check", async () => {
    const { cookie: bobCookie } = await login("bob@firm.com");

    const res = await built.app.inject({
      method: "POST",
      url: `/drafts/${draftId}/cite-check`,
      headers: { cookie: bobCookie, "idempotency-key": "cite-check-unauth" },
      payload: {},
    });
    expect(res.statusCode).toBe(404);
  });
});
