import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  auditEvent, document, documentVersion, matter, matterAcl, translation, user, workspace,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;
let memberId: string;
let matterId: string;
let docId: string;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  if (built) await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
  const [ws] = await db.insert(workspace).values({ name: "Translation Workspace", region: "eu-central-1" }).returning();
  wsId = ws.id;
  const [member] = await db.insert(user).values({ workspaceId: wsId, email: "tr-member@firm.com", name: "Member", idpSubject: "stub|tr-member@firm.com" }).returning();
  memberId = member.id;
  const [m] = await db.insert(matter).values({ workspaceId: wsId, name: "Matter", client: "Client", number: "T-1" }).returning();
  matterId = m.id;
  await db.insert(matterAcl).values({ matterId, principalType: "user", principalId: memberId, level: "manage" });
  const [doc] = await db.insert(document).values({
    workspaceId: wsId, matterId, name: "agreement.pdf", mime: "application/pdf", size: 100,
    hash: "tr-hash", currentVersion: 1, status: "ready",
  }).returning();
  docId = doc.id;
  await db.insert(documentVersion).values({
    documentId: docId, version: 1, storageKey: "tr/v1/agreement.txt",
    extractedText: "This agreement is governed by the laws of England.", pageCount: 1, createdBy: memberId,
  });
});

async function login(email: string) {
  const res = await built.app.inject({ method: "POST", url: "/auth/session", payload: { email } });
  return res.headers["set-cookie"] as string;
}

describe("Document translation", () => {
  it("translates pasted text and records it with audit", async () => {
    const cookie = await login("tr-member@firm.com");
    const res = await built.app.inject({
      method: "POST",
      url: "/translation/text",
      headers: { cookie },
      payload: { text: "Hello world", target_language: "DE" },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().translated_text).toContain("Hello world");
    expect(res.json().provider).toBe("stub");

    const rows = await db.select().from(translation).where(eq(translation.workspaceId, wsId));
    expect(rows).toHaveLength(1);
    const audits = await db.select().from(auditEvent)
      .where(and(eq(auditEvent.resourceType, "translation"), eq(auditEvent.action, "translation.text_created")));
    expect(audits.length).toBe(1);
  });

  it("translates a document into a new Vault document with a version and audit", async () => {
    const cookie = await login("tr-member@firm.com");
    const res = await built.app.inject({
      method: "POST",
      url: "/translation/document",
      headers: { cookie },
      payload: { document_id: docId, target_language: "FR" },
    });
    expect(res.statusCode).toBe(201);
    const translatedDocId = res.json().document.id as string;
    expect(translatedDocId).not.toBe(docId);

    const [doc] = await db.select().from(document).where(eq(document.id, translatedDocId));
    expect(doc.documentType).toBe("translation");
    expect(doc.matterId).toBe(matterId);
    expect(doc.name).toContain("(FR)");
    const versions = await db.select().from(documentVersion).where(eq(documentVersion.documentId, translatedDocId));
    expect(versions).toHaveLength(1);
    const [row] = await db.select().from(translation).where(eq(translation.sourceDocumentId, docId));
    expect(row.translatedDocumentId).toBe(translatedDocId);
    expect(row.targetLanguage).toBe("FR");

    const audits = await db.select().from(auditEvent)
      .where(and(eq(auditEvent.resourceType, "translation"), eq(auditEvent.action, "translation.document_created")));
    expect(audits.length).toBe(1);
  });

  it("denies translating a document the user cannot read (404, no leak)", async () => {
    const [otherWs] = await db.insert(workspace).values({ name: "Other", region: "us-east-1" }).returning();
    const [outsider] = await db.insert(user).values({ workspaceId: otherWs.id, email: "tr-outsider@other.com", name: "Out", idpSubject: "stub|tr-outsider@other.com" }).returning();
    const otherCookie = await login(outsider.email);

    const res = await built.app.inject({
      method: "POST",
      url: "/translation/document",
      headers: { cookie: otherCookie },
      payload: { document_id: docId, target_language: "DE" },
    });
    expect(res.statusCode).toBe(404);
  });

  it("rejects an empty text translation request", async () => {
    const cookie = await login("tr-member@firm.com");
    const res = await built.app.inject({
      method: "POST",
      url: "/translation/text",
      headers: { cookie },
      payload: { text: "   ", target_language: "DE" },
    });
    expect(res.statusCode).toBe(400);
  });
});
