import crypto from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { auditEvent, document, matter, matterAcl, user, workspace, workspaceConnector } from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";
import { queryKnowledgeConnectors } from "../src/modules/threads/knowledge-connectors";
import * as oauthService from "../src/modules/integrations/oauth.service";
import * as graphAndGoogleClients from "../src/modules/integrations/graph-and-google.clients";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;
let matterId: string;
let imanageId: string;
let disabledSharePointId: string;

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
    .values({ name: "DMS Sync Workspace", region: "eu-central-1" })
    .returning();
  wsId = ws.id;

  const [admin] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "admin@firm.com",
      name: "Admin User",
      role: "admin",
      idpSubject: "stub|admin@firm.com",
    })
    .returning();

  await db.insert(user).values({
    workspaceId: ws.id,
    email: "member@firm.com",
    name: "Regular Member",
    role: "member",
    idpSubject: "stub|member@firm.com",
  });

  const [m] = await db
    .insert(matter)
    .values({
      workspaceId: ws.id,
      name: "Cross-Border M&A",
      client: "Northwind",
      number: "2026-DMS",
      leadUserId: admin.id,
    })
    .returning();
  matterId = m.id;

  await db.insert(matterAcl).values({
    matterId: m.id,
    principalType: "user",
    principalId: admin.id,
    level: "manage",
  });

  const [c1] = await db
    .insert(workspaceConnector)
    .values({
      workspaceId: ws.id,
      name: "iManage",
      kind: "API",
      enabled: true,
      health: "healthy",
    })
    .returning();
  imanageId = c1.id;

  const [c2] = await db
    .insert(workspaceConnector)
    .values({
      workspaceId: ws.id,
      name: "SharePoint",
      kind: "API",
      enabled: false,
      health: "healthy",
    })
    .returning();
  disabledSharePointId = c2.id;
});

async function login(email: string) {
  const res = await built.app.inject({
    method: "POST",
    url: "/auth/session",
    payload: { email },
  });
  expect(res.statusCode).toBe(200);
  const raw = res.headers["set-cookie"];
  return String(Array.isArray(raw) ? raw[0] : raw).split(";")[0];
}

describe("Knowledge Connectors & Live DMS Sync", () => {
  it("syncs DMS documents into a permitted matter idempotently and writes audit events", async () => {
    const adminCookie = await login("admin@firm.com");

    const res1 = await built.app.inject({
      method: "POST",
      url: `/admin/connectors/${imanageId}/sync`,
      headers: { cookie: adminCookie, "idempotency-key": crypto.randomUUID() },
      payload: {
        matterId,
        items: [
          {
            externalId: "im-101",
            name: "Executed_SPA_Schedule_A.txt",
            content: "Share Purchase Agreement Schedule A: Purchase price adjustments and closing mechanics.",
          },
        ],
      },
    });
    expect(res1.statusCode).toBe(200);
    const body1 = res1.json();
    expect(body1.provider).toBe("imanage");
    expect(body1.syncedCount).toBe(1);
    expect(body1.skippedCount).toBe(0);

    // Re-syncing identical content should deduplicate by hash
    const res2 = await built.app.inject({
      method: "POST",
      url: `/admin/connectors/${imanageId}/sync`,
      headers: { cookie: adminCookie, "idempotency-key": crypto.randomUUID() },
      payload: {
        matterId,
        items: [
          {
            externalId: "im-101",
            name: "Executed_SPA_Schedule_A.txt",
            content: "Share Purchase Agreement Schedule A: Purchase price adjustments and closing mechanics.",
          },
        ],
      },
    });
    expect(res2.statusCode).toBe(200);
    expect(res2.json().syncedCount).toBe(0);
    expect(res2.json().skippedCount).toBe(1);

    const docs = await db.select().from(document).where(eq(document.matterId, matterId));
    expect(docs).toHaveLength(1);
    expect(docs[0].documentType).toBe("dms_sync");

    const syncEvents = await db.select().from(auditEvent).where(eq(auditEvent.action, "connector.synced"));
    expect(syncEvents).toHaveLength(2);
  });

  it("blocks non-admin callers and disabled connectors, and filters disabled connectors from thread retrieval", async () => {
    const memberCookie = await login("member@firm.com");
    const adminCookie = await login("admin@firm.com");

    const memberRes = await built.app.inject({
      method: "POST",
      url: `/admin/connectors/${imanageId}/sync`,
      headers: { cookie: memberCookie, "idempotency-key": crypto.randomUUID() },
      payload: { matterId },
    });
    expect([403, 404]).toContain(memberRes.statusCode);

    const disabledRes = await built.app.inject({
      method: "POST",
      url: `/admin/connectors/${disabledSharePointId}/sync`,
      headers: { cookie: adminCookie, "idempotency-key": crypto.randomUUID() },
      payload: { matterId },
    });
    expect(disabledRes.statusCode).toBe(409);

    // Disable iManage in DB and verify queryKnowledgeConnectors skips it while still serving EDGAR & LexisNexis
    await db
      .update(workspaceConnector)
      .set({ enabled: false })
      .where(eq(workspaceConnector.id, imanageId));

    const chunks = await queryKnowledgeConnectors({
      db,
      workspaceId: wsId,
      activeConnectors: ["iManage", "EDGAR", "LexisNexis"],
      query: "indemnification liability cap",
    });
    const connectorsReturned = chunks.map((c) => c.connector);
    expect(connectorsReturned).not.toContain("iManage");
    expect(connectorsReturned).toContain("EDGAR");
    expect(connectorsReturned).toContain("LexisNexis");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("requires explicit admin enablement for Gmail and Google Drive before returning chunks", async () => {
    vi.spyOn(oauthService, "getValidOAuthToken").mockResolvedValue("mock-oauth-token");
    vi.spyOn(graphAndGoogleClients, "searchGoogleGmail").mockResolvedValue([
      { id: "msg-1", title: "Merger Agreement", snippet: "Closing terms", source: "gmail" },
    ]);
    vi.spyOn(graphAndGoogleClients, "searchGoogleDrive").mockResolvedValue([
      { id: "file-1", title: "Merger Agreement.docx", snippet: "Draft v2", source: "google_drive" },
    ]);

    const active = ["Gmail", "Google Drive"];

    // No connector rows -> fail closed, no mailbox/file chunks returned
    const notRegistered = await queryKnowledgeConnectors({ db, workspaceId: wsId, activeConnectors: active, query: "merger agreement" });
    expect(notRegistered.map((c) => c.connector)).not.toContain("Gmail");
    expect(notRegistered.map((c) => c.connector)).not.toContain("Google Drive");

    // Register both connectors (enabled) and re-query
    await db.insert(workspaceConnector).values([
      { workspaceId: wsId, name: "Gmail", kind: "API", enabled: true },
      { workspaceId: wsId, name: "Google Drive", kind: "API", enabled: true },
    ]);
    const registered = await queryKnowledgeConnectors({ db, workspaceId: wsId, activeConnectors: active, query: "merger agreement" });
    expect(registered.map((c) => c.connector)).toContain("Gmail");
    expect(registered.map((c) => c.connector)).toContain("Google Drive");

    // Disabling Gmail removes it but leaves Drive
    await db.update(workspaceConnector).set({ enabled: false }).where(eq(workspaceConnector.name, "Gmail"));
    const afterDisable = await queryKnowledgeConnectors({ db, workspaceId: wsId, activeConnectors: active, query: "merger agreement" });
    expect(afterDisable.map((c) => c.connector)).not.toContain("Gmail");
    expect(afterDisable.map((c) => c.connector)).toContain("Google Drive");
  });

  it("requires explicit admin enablement for Microsoft Teams before returning chunks", async () => {
    vi.spyOn(oauthService, "getValidOAuthToken").mockResolvedValue("mock-oauth-token");
    vi.spyOn(graphAndGoogleClients, "searchMicrosoftTeams").mockResolvedValue([
      { id: "teams-1", title: "Closing Checklist", snippet: "Sign-off thread", source: "microsoft_teams" },
    ]);

    const active = ["Microsoft Teams"];
    const before = await queryKnowledgeConnectors({ db, workspaceId: wsId, activeConnectors: active, query: "closing checklist" });
    expect(before.map((c) => c.connector)).not.toContain("Microsoft Teams");

    await db.insert(workspaceConnector).values({ workspaceId: wsId, name: "Microsoft Teams", kind: "API", enabled: true });
    const after = await queryKnowledgeConnectors({ db, workspaceId: wsId, activeConnectors: active, query: "closing checklist" });
    expect(after.map((c) => c.connector)).toContain("Microsoft Teams");
  });
});
