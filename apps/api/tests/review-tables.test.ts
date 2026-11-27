import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  auditEvent,
  document,
  matter,
  matterAcl,
  reviewTable,
  reviewTableChange,
  user,
  workspace,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;
let ownerId: string;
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

  const [ws] = await db.insert(workspace).values({ name: "RT Workspace", region: "us-east-1" }).returning();
  wsId = ws.id;

  const [owner] = await db
    .insert(user)
    .values({ workspaceId: wsId, email: "rt-owner@firm.com", name: "Owner", idpSubject: "stub|rt-owner@firm.com" })
    .returning();
  ownerId = owner.id;

  const [m] = await db
    .insert(matter)
    .values({ workspaceId: wsId, name: "RT Matter", client: "Client Co", number: "RT-01", leadUserId: ownerId })
    .returning();
  matterId = m.id;

  await db.insert(matterAcl).values({
    matterId,
    principalType: "user",
    principalId: ownerId,
    level: "manage",
  });
});

async function login(email: string) {
  const res = await built.app.inject({
    method: "POST",
    url: "/auth/session",
    payload: { email },
  });
  return res.headers["set-cookie"] as string;
}

describe("review tables cell verification, locking, and incremental sync", () => {
  it("verifies and locks a cell, rejects edits while locked, and denies unauthorized users with 404", async () => {
    const ownerCookie = await login("rt-owner@firm.com");
    const otherCookie = await login("other-lawyer@firm.com");

    const [doc] = await db
      .insert(document)
      .values({
        workspaceId: wsId,
        matterId,
        name: "MSA.pdf",
        mime: "application/pdf",
        size: 1024,
        hash: "hash-1",
        currentVersion: 1,
        status: "ready",
      })
      .returning();

    const [table] = await db
      .insert(reviewTable)
      .values({
        workspaceId: wsId,
        matterId,
        name: "Diligence Table",
        columns: [{ name: "Parties", type: "Text" }],
        rows: [
          {
            documentId: doc.id,
            documentName: doc.name,
            extractedVersion: 1,
            Parties: {
              value: "Acme & Northwind",
              status: "supported",
              citations: [],
              verificationStatus: "unverified",
              locked: false,
            },
          },
        ],
        createdBy: ownerId,
      })
      .returning();

    // Negative permission check: outsider gets 404
    const denied = await built.app.inject({
      method: "PATCH",
      url: `/review-tables/${table.id}/cells`,
      headers: { cookie: otherCookie },
      payload: { documentId: doc.id, column: "Parties", verificationStatus: "verified" },
    });
    expect(denied.statusCode).toBe(404);

    // Verify and lock cell
    const verifyRes = await built.app.inject({
      method: "PATCH",
      url: `/review-tables/${table.id}/cells`,
      headers: { cookie: ownerCookie },
      payload: { documentId: doc.id, column: "Parties", verificationStatus: "verified", locked: true },
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.json().cell.verificationStatus).toBe("verified");
    expect(verifyRes.json().cell.locked).toBe(true);

    // Editing value while locked returns 409 Conflict
    const conflictRes = await built.app.inject({
      method: "PATCH",
      url: `/review-tables/${table.id}/cells`,
      headers: { cookie: ownerCookie },
      payload: { documentId: doc.id, column: "Parties", value: "Tampered" },
    });
    expect(conflictRes.statusCode).toBe(409);

    // Unlock and edit value succeeds
    const unlockEditRes = await built.app.inject({
      method: "PATCH",
      url: `/review-tables/${table.id}/cells`,
      headers: { cookie: ownerCookie },
      payload: { documentId: doc.id, column: "Parties", locked: false, value: "Acme & Northwind LLC" },
    });
    expect(unlockEditRes.statusCode).toBe(200);
    expect(unlockEditRes.json().cell.value).toBe("Acme & Northwind LLC");

    // Verify change & audit trail
    const changes = await db
      .select()
      .from(reviewTableChange)
      .where(and(eq(reviewTableChange.tableId, table.id), eq(reviewTableChange.kind, "cell_verify")));
    expect(changes.length).toBeGreaterThanOrEqual(2);

    const audits = await db
      .select()
      .from(auditEvent)
      .where(and(eq(auditEvent.resourceId, table.id), eq(auditEvent.action, "review_table.updated")));
    expect(audits.length).toBeGreaterThanOrEqual(2);
  });

  it("syncs only new or updated matter documents and denies unauthorized users with 404", async () => {
    const ownerCookie = await login("rt-owner@firm.com");
    const otherCookie = await login("outsider@firm.com");

    const [doc1] = await db
      .insert(document)
      .values({
        workspaceId: wsId,
        matterId,
        name: "Doc1.pdf",
        mime: "application/pdf",
        size: 512,
        hash: "h1",
        currentVersion: 1,
        status: "ready",
      })
      .returning();

    const [table] = await db
      .insert(reviewTable)
      .values({
        workspaceId: wsId,
        matterId,
        name: "Sync Table",
        columns: [{ name: "Parties", type: "Text" }],
        rows: [{ documentId: doc1.id, documentName: doc1.name, extractedVersion: 1 }],
        createdBy: ownerId,
      })
      .returning();

    // Negative permission check
    const denied = await built.app.inject({
      method: "POST",
      url: `/review-tables/${table.id}/sync`,
      headers: { cookie: otherCookie, "idempotency-key": "rt-sync-denied" },
    });
    expect(denied.statusCode).toBe(404);

    // Up to date -> synced: false
    const upToDate = await built.app.inject({
      method: "POST",
      url: `/review-tables/${table.id}/sync`,
      headers: { cookie: ownerCookie, "idempotency-key": "rt-sync-1" },
    });
    expect(upToDate.statusCode).toBe(200);
    expect(upToDate.json().synced).toBe(false);
    expect(upToDate.json().queued).toBe(0);

    // Add a new ready document to the matter -> sync queues only doc2
    await db.insert(document).values({
      workspaceId: wsId,
      matterId,
      name: "Doc2.pdf",
      mime: "application/pdf",
      size: 512,
      hash: "h2",
      currentVersion: 1,
      status: "ready",
    });

    const syncNew = await built.app.inject({
      method: "POST",
      url: `/review-tables/${table.id}/sync`,
      headers: { cookie: ownerCookie, "idempotency-key": "rt-sync-2" },
    });
    expect(syncNew.statusCode).toBe(202);
    expect(syncNew.json().synced).toBe(true);
    expect(syncNew.json().queued).toBe(1);
    expect(syncNew.json().extraction.totalDocuments).toBe(1);
  });

  it("bulk verifies many cells in one action with a single change and audit record, and denies outsiders", async () => {
    const ownerCookie = await login("rt-owner@firm.com");
    const otherCookie = await login("other-lawyer@firm.com");

    const docs = await Promise.all(
      ["Bulk1.pdf", "Bulk2.pdf"].map((name, i) =>
        db.insert(document).values({
          workspaceId: wsId,
          matterId,
          name,
          mime: "application/pdf",
          size: 512,
          hash: `bulk-hash-${i}`,
          currentVersion: 1,
          status: "ready",
        }).returning().then((rows) => rows[0]),
      ),
    );

    const [table] = await db.insert(reviewTable).values({
      workspaceId: wsId,
      matterId,
      name: "Bulk Table",
      columns: [{ name: "Parties" }, { name: "Governing Law" }],
      rows: docs.flatMap((doc) => ["Parties", "Governing Law"].map((column) => ({
        documentId: doc.id,
        documentName: doc.name,
        extractedVersion: 1,
        [column]: { value: "x", status: "supported", citations: [], verificationStatus: "unverified", locked: false },
      }))),
      createdBy: ownerId,
    }).returning();

    const cells = docs.flatMap((doc) => [
      { documentId: doc.id, column: "Parties" },
      { documentId: doc.id, column: "Governing Law" },
    ]);

    // Negative permission check: outsider gets 404
    const denied = await built.app.inject({
      method: "PATCH",
      url: `/review-tables/${table.id}/cells/bulk`,
      headers: { cookie: otherCookie },
      payload: { cells, verificationStatus: "verified" },
    });
    expect(denied.statusCode).toBe(404);

    const before = await db.select().from(reviewTable).where(eq(reviewTable.id, table.id)).then((r) => r[0]);
    const bulk = await built.app.inject({
      method: "PATCH",
      url: `/review-tables/${table.id}/cells/bulk`,
      headers: { cookie: ownerCookie },
      payload: { cells, verificationStatus: "verified" },
    });
    expect(bulk.statusCode).toBe(200);
    expect(bulk.json().applied).toBe(4);
    const after = bulk.json().table;
    expect(after.version).toBe(before.version + 1);
    for (const row of after.rows as Array<Record<string, unknown>>) {
      for (const key of ["Parties", "Governing Law"]) {
        expect((row[key] as { verificationStatus: string }).verificationStatus).toBe("verified");
      }
    }

    // Exactly one bulk change and one audit entry for the batch
    const bulkChanges = await db.select().from(reviewTableChange)
      .where(and(eq(reviewTableChange.tableId, table.id), eq(reviewTableChange.kind, "cells_bulk_update")));
    expect(bulkChanges).toHaveLength(1);
    expect((bulkChanges[0].payload as { cells: unknown[] }).cells).toHaveLength(4);

    const auditRows = await db.select().from(auditEvent)
      .where(and(eq(auditEvent.resourceId, table.id), eq(auditEvent.action, "review_table.updated")));
    expect(auditRows.some((a) => (a.payload as { kind?: string })?.kind === "cells_bulk_update")).toBe(true);

    // Locked cells are skipped by a bulk verification action
    const lockedBulk = await built.app.inject({
      method: "PATCH",
      url: `/review-tables/${table.id}/cells/bulk`,
      headers: { cookie: ownerCookie },
      payload: { cells: [{ documentId: docs[0].id, column: "Parties" }], locked: true },
    });
    expect(lockedBulk.statusCode).toBe(200);
    const unverify = await built.app.inject({
      method: "PATCH",
      url: `/review-tables/${table.id}/cells/bulk`,
      headers: { cookie: ownerCookie },
      payload: { cells: [{ documentId: docs[0].id, column: "Parties" }], verificationStatus: "unverified" },
    });
    expect(unverify.json().applied).toBe(0);
  });

  it("rejects duplicate cells and an empty patch in a bulk request", async () => {
    const ownerCookie = await login("rt-owner@firm.com");
    const [doc] = await db.insert(document).values({
      workspaceId: wsId,
      matterId,
      name: "Dup.pdf",
      mime: "application/pdf",
      size: 512,
      hash: "dup-hash",
      currentVersion: 1,
      status: "ready",
    }).returning();
    const [table] = await db.insert(reviewTable).values({
      workspaceId: wsId,
      matterId,
      name: "Dup Table",
      columns: [{ name: "Parties" }],
      rows: [{ documentId: doc.id, documentName: doc.name, extractedVersion: 1, Parties: { value: "x", verificationStatus: "unverified", locked: false } }],
      createdBy: ownerId,
    }).returning();

    const duplicate = await built.app.inject({
      method: "PATCH",
      url: `/review-tables/${table.id}/cells/bulk`,
      headers: { cookie: ownerCookie },
      payload: {
        cells: [{ documentId: doc.id, column: "Parties" }, { documentId: doc.id, column: "Parties" }],
        verificationStatus: "verified",
      },
    });
    expect(duplicate.statusCode).toBe(400);

    const emptyPatch = await built.app.inject({
      method: "PATCH",
      url: `/review-tables/${table.id}/cells/bulk`,
      headers: { cookie: ownerCookie },
      payload: { cells: [{ documentId: doc.id, column: "Parties" }] },
    });
    expect(emptyPatch.statusCode).toBe(400);
  });
});
