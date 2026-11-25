import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import {
  auditEvent,
  document,
  documentVersion,
  matter,
  matterAcl,
  user,
  workspace,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import type { BuiltApp } from "../src/server";

const storageDir = mkdtempSync(path.join(tmpdir(), "harvey-drafts-"));
process.env["UPLOAD_DIR"] = storageDir;
const { buildApp } = await import("../src/server");

const db = createTestDb();
let built: BuiltApp;
let workspaceId: string;
let ownerEmail: string;
let matterId: string;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  if (built) await built.app.close();
  rmSync(storageDir, { recursive: true, force: true });
});

beforeEach(async () => {
  await truncateAll(db);
  const [ws] = await db.insert(workspace).values({
    name: "Draft persistence test",
    region: "eu-central-1",
  }).returning();
  const [owner] = await db.insert(user).values({
    workspaceId: ws.id,
    email: "draft-owner@firm.com",
    name: "Draft Owner",
    idpSubject: "stub|draft-owner@firm.com",
  }).returning();
  const [matterRow] = await db.insert(matter).values({
    workspaceId: ws.id,
    name: "Draft Matter",
    client: "Client",
    number: "DR-1",
  }).returning();
  await db.insert(matterAcl).values({
    matterId: matterRow.id,
    principalType: "user",
    principalId: owner.id,
    level: "manage",
  });
  workspaceId = ws.id;
  ownerEmail = owner.email;
  matterId = matterRow.id;
});

async function login(email: string) {
  const response = await built.app.inject({
    method: "POST",
    url: "/auth/session",
    payload: { email },
  });
  const raw = response.headers["set-cookie"];
  return (Array.isArray(raw) ? raw[0] : raw)?.split(";")[0] ?? "";
}

describe("draft persistence", () => {
  it("creates an audited draft, lists only permitted drafts, and saves versions with optimistic concurrency", async () => {
    const ownerCookie = await login(ownerEmail);
    const created = await built.app.inject({
      method: "POST",
      url: "/drafts",
      headers: { cookie: ownerCookie, "idempotency-key": "draft-create-test" },
      payload: {
        matter_id: matterId,
        title: "Résumé draft",
        content_text: "# Résumé draft\n\nFirst saved version.",
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().document).toMatchObject({
      documentType: "draft",
      currentVersion: 1,
      name: "Résumé draft",
    });

    const draftId = created.json().document.id as string;
    expect(created.json().version.storageKey).toBeUndefined();
    const [persistedDocument] = await db.select().from(document).where(eq(document.id, draftId));
    const [persistedVersion] = await db.select().from(documentVersion).where(eq(documentVersion.documentId, draftId));
    expect(persistedDocument.documentType).toBe("draft");
    expect(persistedVersion.extractedText).toContain("Résumé draft");
    expect(readFileSync(persistedVersion.storageKey, "utf8")).toContain("First saved version.");
    const details = await built.app.inject({
      method: "GET",
      url: `/documents/${draftId}`,
      headers: { cookie: ownerCookie },
    });
    expect(details.json().document.documentType).toBe("draft");
    const versionHistory = await built.app.inject({
      method: "GET",
      url: `/documents/${draftId}/versions`,
      headers: { cookie: ownerCookie },
    });
    expect(versionHistory.json().versions[0].storageKey).toBeUndefined();

    const listed = await built.app.inject({ method: "GET", url: "/drafts", headers: { cookie: ownerCookie } });
    expect(listed.json().drafts.map((draft: { id: string }) => draft.id)).toEqual([draftId]);

    const strangerCookie = await login("stranger@firm.com");
    const hidden = await built.app.inject({ method: "GET", url: "/drafts", headers: { cookie: strangerCookie } });
    expect(hidden.json().drafts).toEqual([]);

    const saved = await built.app.inject({
      method: "POST",
      url: `/documents/${draftId}/versions`,
      headers: { cookie: ownerCookie, "idempotency-key": "draft-version-2", "if-match": "\"1\"" },
      payload: { content_text: "Second saved version." },
    });
    expect(saved.statusCode).toBe(201);
    expect(saved.json().version.version).toBe(2);
    expect(saved.json().version.storageKey).toBeUndefined();
    const [updatedDocument] = await db.select().from(document).where(eq(document.id, draftId));
    expect(updatedDocument.currentVersion).toBe(2);
    expect(updatedDocument.hash).toBe(createHash("sha256").update("Second saved version.", "utf8").digest("hex"));

    const stale = await built.app.inject({
      method: "POST",
      url: `/documents/${draftId}/versions`,
      headers: { cookie: ownerCookie, "idempotency-key": "draft-version-stale", "if-match": "\"1\"" },
      payload: { content_text: "Stale edit." },
    });
    expect(stale.statusCode).toBe(409);
    expect((await db.select().from(documentVersion).where(eq(documentVersion.documentId, draftId))).map((version) => version.version)).toEqual([1, 2]);

    const auditRows = await db.select().from(auditEvent).where(eq(auditEvent.resourceId, draftId));
    expect(auditRows.map((event) => event.action)).toEqual(expect.arrayContaining([
      "draft.created",
      "draft.viewed",
      "draft.versions_viewed",
      "document.version_created",
    ]));
    expect(persistedDocument.workspaceId).toBe(workspaceId);
    expect(persistedDocument.matterId).toBe(matterId);
  });

  it("rejects draft creation without matter write permission", async () => {
    const [otherMatter] = await db.insert(matter).values({
      workspaceId,
      name: "Restricted Matter",
      client: "Client",
      number: "DR-2",
    }).returning();
    const response = await built.app.inject({
      method: "POST",
      url: "/drafts",
      headers: { cookie: await login(ownerEmail), "idempotency-key": "draft-denied-test" },
      payload: {
        matter_id: otherMatter.id,
        title: "Not allowed",
        content_text: "Must not persist.",
      },
    });
    expect(response.statusCode).toBe(404);
    const rows = await db.select().from(document).where(eq(document.documentType, "draft"));
    expect(rows).toEqual([]);
  });
});
