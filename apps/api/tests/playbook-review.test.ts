import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  auditEvent,
  document,
  documentVersion,
  guidanceRule,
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
    .values({ name: "Playbook Workspace", region: "eu-central-1" })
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
      name: "Vendor MSA",
      client: "Acme Corp",
      number: "2026-PB",
      leadUserId: alice.id,
    })
    .returning();

  await db.insert(matterAcl).values({
    matterId: matterA.id,
    principalType: "user",
    principalId: alice.id,
    level: "manage",
  });

  await db.insert(guidanceRule).values({
    workspaceId: ws.id,
    title: "Anti-Assignment Clause",
    body: "Neither party may assign this Agreement without prior written consent.",
    enabled: true,
  });

  const [draft] = await db
    .insert(document)
    .values({
      workspaceId: ws.id,
      matterId: matterA.id,
      name: "Vendor MSA Draft",
      mime: "text/plain",
      size: 256,
      hash: "pb-draft",
      currentVersion: 1,
      status: "ready",
      documentType: "draft",
    })
    .returning();
  draftId = draft.id;

  await db.insert(documentVersion).values({
    documentId: draft.id,
    version: 1,
    storageKey: "drafts/pb.txt",
    extractedText:
      "Limitation of Liability: Seller's aggregate liability shall not exceed $50,000. " +
      "Governing Law: This Agreement is governed by the laws of Delaware.",
    pageCount: 1,
    createdBy: alice.id,
  });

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

describe("Contract Intelligence Playbook Review (POST /drafts/:id/playbook-review)", () => {
  it("evaluates draft against playbook and firm guidance rules, returns redline suggestions, and writes audit", async () => {
    const { cookie } = await login("alice@firm.com");

    const res = await built.app.inject({
      method: "POST",
      url: `/drafts/${draftId}/playbook-review`,
      headers: { cookie, "idempotency-key": "pb-review-1" },
      payload: { playbookId: "msa" },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.playbook).toEqual({ id: "msa", name: "Master Services Agreement (MSA)" });
    expect(body.summary).toEqual({
      total: 5,
      compliant: 2,
      deviation: 1,
      missing: 2,
    });

    const missingIndemnity = body.findings.find((f: { id: string }) => f.id === "msa-indemnity");
    expect(missingIndemnity).toMatchObject({
      status: "missing",
      redlineSuggestion: {
        label: "Insert Mutual Indemnification",
      },
    });
    expect(missingIndemnity.redlineSuggestion.insertText).toContain("++");

    const guidanceFinding = body.findings.find((f: { source: string }) => f.source === "firm_guidance");
    expect(guidanceFinding).toMatchObject({
      clause: "Anti-Assignment Clause",
      status: "deviation",
    });

    const events = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "draft.playbook_reviewed"));
    expect(events).toHaveLength(1);
    expect(events[0].resourceId).toBe(draftId);
  });

  it("returns 404 when unauthorized user runs playbook review", async () => {
    const { cookie: bobCookie } = await login("bob@firm.com");

    const res = await built.app.inject({
      method: "POST",
      url: `/drafts/${draftId}/playbook-review`,
      headers: { cookie: bobCookie, "idempotency-key": "pb-review-unauth" },
      payload: { playbookId: "msa" },
    });
    expect(res.statusCode).toBe(404);
  });
});
