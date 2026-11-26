import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  auditEvent,
  matter,
  matterAcl,
  reviewTable,
  user,
  workspace,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";
import { autoSyncReviewTablesForMatter } from "../src/modules/review-tables/auto-sync";
import { logger } from "@harvey/shared";

const db = createTestDb();
let built: BuiltApp;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  await built?.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
});

describe("Review Table Auto-Sync on Vault Upload", () => {
  it("appends a pending row with unverified cells for newly uploaded matter documents and writes audit", async () => {
    const [ws] = await db
      .insert(workspace)
      .values({ name: "AutoSync Workspace", region: "eu-central-1" })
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

    const [m] = await db
      .insert(matter)
      .values({
        workspaceId: ws.id,
        name: "M&A Data Room",
        client: "Acme",
        number: "2026-AS",
        leadUserId: alice.id,
      })
      .returning();

    await db.insert(matterAcl).values({
      matterId: m.id,
      principalType: "user",
      principalId: alice.id,
      level: "manage",
    });

    const [tbl] = await db
      .insert(reviewTable)
      .values({
        workspaceId: ws.id,
        matterId: m.id,
        name: "Diligence Matrix",
        columns: [{ key: "governing_law", label: "Governing Law" }],
        rows: [
          {
            documentId: "00000000-0000-4000-8000-000000000099",
            documentName: "Existing.pdf",
            status: "complete",
            cells: {
              governing_law: { value: "Delaware", verificationStatus: "verified", locked: true },
            },
          },
        ],
      })
      .returning();

    const synced = await autoSyncReviewTablesForMatter({
      db,
      logger,
      workspaceId: ws.id,
      matterId: m.id,
      actorId: alice.id,
      doc: { id: "00000000-0000-4000-8000-000000000100", name: "New Side Letter.pdf" },
      traceId: "trace-autosync-1",
    });

    expect(synced).toBe(1);

    const [updated] = await db
      .select()
      .from(reviewTable)
      .where(eq(reviewTable.id, tbl.id));
    const rows = updated!.rows as Array<Record<string, unknown>>;
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      documentName: "Existing.pdf",
      cells: { governing_law: { value: "Delaware", locked: true } },
    });
    expect(rows[1]).toMatchObject({
      documentName: "New Side Letter.pdf",
      status: "pending",
      cells: { governing_law: { value: null, verificationStatus: "unverified", locked: false } },
    });

    const audits = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "review_table.auto_synced"));
    expect(audits).toHaveLength(1);
  });

  it("suggests structured review table columns from a natural-language goal", async () => {
    const [ws] = await db
      .insert(workspace)
      .values({ name: "Suggest Columns Workspace", region: "eu-central-1" })
      .returning();

    await db.insert(user).values({
      workspaceId: ws.id,
      email: "alice@firm.com",
      name: "Alice Partner",
      idpSubject: "stub|alice@firm.com",
    });

    const loginRes = await built.app.inject({
      method: "POST",
      url: "/auth/session",
      payload: { email: "alice@firm.com" },
    });
    const raw = loginRes.headers["set-cookie"];
    const cookie = (Array.isArray(raw) ? raw[0] : raw)?.split(";")[0] ?? "";

    const res = await built.app.inject({
      method: "POST",
      url: "/review-tables/suggest-columns",
      headers: { cookie, "idempotency-key": "suggest-cols-1" },
      payload: {
        goal: "Review vendor MSAs for governing law, liability cap, termination notice, and auto-renewal.",
      },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    const names = body.columns.map((c: { name: string }) => c.name);
    expect(names).toContain("Governing Law");
    expect(names).toContain("Limitation of Liability");
    expect(names).toContain("Termination & Notice");
    expect(names).toContain("Term & Auto-Renewal");
  });
});
