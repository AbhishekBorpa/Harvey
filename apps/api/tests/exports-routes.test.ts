import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { document, documentVersion, matter, matterAcl, reviewTable, user, workspace } from "@harvey/db";
import { eq } from "drizzle-orm";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let creatorCookie: string;
let reviewerCookie: string;
let outsiderCookie: string;
let tableId: string;
let documentId: string;
let previousExportDirectory: string | undefined;
let testExportDirectory: string | undefined;

beforeAll(async () => {
  previousExportDirectory = process.env["EXPORT_DIR"];
  testExportDirectory = await mkdtemp(path.join(os.tmpdir(), "harvey-export-tests-"));
  process.env["EXPORT_DIR"] = testExportDirectory;
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  if (built) await built.app.close();
  if (testExportDirectory) await rm(testExportDirectory, { recursive: true, force: true });
  if (previousExportDirectory === undefined) delete process.env["EXPORT_DIR"];
  else process.env["EXPORT_DIR"] = previousExportDirectory;
});

beforeEach(async () => {
  await truncateAll(db);
  const [ws] = await db.insert(workspace).values({ name: "Export Workspace", region: "eu-central-1" }).returning();
  const [creator] = await db.insert(user).values({
    workspaceId: ws.id,
    email: "exporter@firm.com",
    name: "Exporter",
    idpSubject: "stub|exporter@firm.com",
  }).returning();
  const [reviewer] = await db.insert(user).values({
    workspaceId: ws.id,
    email: "reviewer@firm.com",
    name: "Reviewer",
    idpSubject: "stub|reviewer@firm.com",
  }).returning();
  await db.insert(user).values({
    workspaceId: ws.id,
    email: "outsider@firm.com",
    name: "Outsider",
    idpSubject: "stub|outsider@firm.com",
  });
  const [matterRow] = await db.insert(matter).values({
    workspaceId: ws.id,
    name: "Export Matter",
    client: "Client",
    number: "EXP-1",
    leadUserId: creator.id,
  }).returning();
  await db.insert(matterAcl).values([
    { matterId: matterRow.id, principalType: "user", principalId: creator.id, level: "edit" },
    { matterId: matterRow.id, principalType: "user", principalId: reviewer.id, level: "manage" },
  ]);
  const [table] = await db.insert(reviewTable).values({
    workspaceId: ws.id,
    matterId: matterRow.id,
    name: "Contract review",
    columns: [{ name: "Status" }, { name: "Comment" }],
    rows: [{ documentId: "contract-1", Status: "Signed", Comment: "=SUM(1,1)" }],
    createdBy: creator.id,
  }).returning();
  tableId = table.id;
  const [doc] = await db.insert(document).values({
    workspaceId: ws.id,
    matterId: matterRow.id,
    name: "Contract.txt",
    mime: "text/plain",
    size: 12,
    hash: "test-hash",
    currentVersion: 1,
    status: "ready",
  }).returning();
  documentId = doc.id;
  await db.insert(documentVersion).values({
    documentId: doc.id,
    version: 1,
    storageKey: "/unused/contract.txt",
    extractedText: "Approved contract text",
    pageCount: 1,
    createdBy: creator.id,
  });

  creatorCookie = await login("exporter@firm.com");
  reviewerCookie = await login("reviewer@firm.com");
  outsiderCookie = await login("outsider@firm.com");
});

async function login(email: string): Promise<string> {
  const response = await built.app.inject({
    method: "POST",
    url: "/auth/session",
    payload: { email },
  });
  const raw = response.headers["set-cookie"];
  return (Array.isArray(raw) ? raw[0] : raw)?.split(";")[0] ?? "";
}

describe("export approval and download", () => {
  it("requires a different authorized approver and generates a permission-checked table export", async () => {
    const requested = await built.app.inject({
      method: "POST",
      url: `/review-tables/${tableId}/exports`,
      headers: { cookie: creatorCookie, "idempotency-key": "table-export-request" },
      payload: { format: "csv" },
    });
    expect(requested.statusCode).toBe(202);
    const exportId = requested.json().export.id;
    await db.update(reviewTable).set({
      rows: [{ documentId: "contract-1", Status: "Amended after request" }],
    }).where(eq(reviewTable.id, tableId));

    const selfApproval = await built.app.inject({
      method: "POST",
      url: `/exports/${exportId}/approve`,
      headers: { cookie: creatorCookie },
    });
    expect(selfApproval.statusCode).toBe(403);

    const hidden = await built.app.inject({
      method: "GET",
      url: "/exports",
      headers: { cookie: outsiderCookie },
    });
    expect(hidden.statusCode).toBe(200);
    expect(hidden.json().exports).toEqual([]);

    const approved = await built.app.inject({
      method: "POST",
      url: `/exports/${exportId}/approve`,
      headers: { cookie: reviewerCookie },
    });
    expect(approved.statusCode).toBe(200);
    expect(approved.json().export.status).toBe("ready");

    const download = await built.app.inject({
      method: "GET",
      url: `/exports/${exportId}/download`,
      headers: { cookie: reviewerCookie },
    });
    expect(download.statusCode).toBe(200);
    expect(download.headers["content-type"]).toContain("text/csv");
    expect(download.body).toContain('"Status"');
    expect(download.body).toContain('"Signed"');
    expect(download.body).toContain("\"'=SUM(1,1)\"");
    expect(download.body).not.toContain("Amended after request");

    const deniedDownload = await built.app.inject({
      method: "GET",
      url: `/exports/${exportId}/download`,
      headers: { cookie: outsiderCookie },
    });
    expect(deniedDownload.statusCode).toBe(404);
  });

  it("exports the document version captured when the request was made", async () => {
    const requested = await built.app.inject({
      method: "POST",
      url: `/documents/${documentId}/exports`,
      headers: { cookie: creatorCookie, "idempotency-key": "document-export-request" },
      payload: { format: "txt" },
    });
    expect(requested.statusCode).toBe(202);
    const exportId = requested.json().export.id;
    await db.insert(documentVersion).values({
      documentId,
      version: 2,
      storageKey: "/unused/contract-v2.txt",
      extractedText: "Updated contract text",
      pageCount: 1,
    });
    await db.update(document).set({ currentVersion: 2, name: "Contract-v2.txt" })
      .where(eq(document.id, documentId));

    const approved = await built.app.inject({
      method: "POST",
      url: `/exports/${exportId}/approve`,
      headers: { cookie: reviewerCookie },
    });
    expect(approved.statusCode).toBe(200);
    expect(approved.json().export.status).toBe("ready");

    const download = await built.app.inject({
      method: "GET",
      url: `/exports/${exportId}/download`,
      headers: { cookie: reviewerCookie },
    });
    expect(download.statusCode).toBe(200);
    expect(download.body).toBe("Approved contract text");
    expect(download.body).not.toContain("Updated contract text");
  });
});
