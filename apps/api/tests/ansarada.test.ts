import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  auditEvent, document, matter, matterAcl, user, workspace, workspaceConnector,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;
let matterId: string;
let connectorId: string;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  if (built) await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
  const [ws] = await db.insert(workspace).values({ name: "Ansarada Workspace", region: "eu-central-1" }).returning();
  wsId = ws.id;
  const [member] = await db.insert(user).values({ workspaceId: wsId, email: "ans-member@firm.com", name: "Member", idpSubject: "stub|ans-member@firm.com" }).returning();
  const [m] = await db.insert(matter).values({ workspaceId: wsId, name: "Deal", client: "Client", number: "A-1" }).returning();
  matterId = m.id;
  await db.insert(matterAcl).values({ matterId, principalType: "user", principalId: member.id, level: "manage" });
  const [c] = await db.insert(workspaceConnector).values({ workspaceId: wsId, name: "Ansarada", kind: "API", enabled: true }).returning();
  connectorId = c.id;
});

async function login(email: string) {
  const res = await built.app.inject({ method: "POST", url: "/auth/session", payload: { email } });
  return res.headers["set-cookie"] as string;
}

describe("Ansarada data-room import", () => {
  it("browses a data room and imports selected files into a matter with audit", async () => {
    const cookie = await login("ans-member@firm.com");
    const filesRes = await built.app.inject({
      method: "GET",
      url: "/ansarada/rooms/deal-room-1/files",
      headers: { cookie },
    });
    expect(filesRes.statusCode).toBe(200);
    const files = filesRes.json().files as Array<{ id: string; name: string }>;
    expect(files.length).toBeGreaterThan(0);

    const importRes = await built.app.inject({
      method: "POST",
      url: "/ansarada/import",
      headers: { cookie },
      payload: { connectorId, matterId, roomId: "deal-room-1", file_ids: [files[0].id, files[1].id] },
    });
    expect(importRes.statusCode).toBe(200);
    expect(importRes.json().syncedCount).toBe(2);

    const docs = await db.select().from(document).where(and(eq(document.workspaceId, wsId), eq(document.matterId, matterId)));
    expect(docs).toHaveLength(2);
    expect(docs.every((d) => d.documentType === "dms_sync")).toBe(true);

    const audits = await db.select().from(auditEvent)
      .where(and(eq(auditEvent.resourceType, "connector"), eq(auditEvent.action, "ansarada.imported")));
    expect(audits.length).toBe(1);
  });

  it("blocks import when the connector is disabled", async () => {
    const cookie = await login("ans-member@firm.com");
    await db.update(workspaceConnector).set({ enabled: false }).where(eq(workspaceConnector.id, connectorId));
    const res = await built.app.inject({
      method: "POST",
      url: "/ansarada/import",
      headers: { cookie },
      payload: { connectorId, matterId, roomId: "deal-room-1", file_ids: ["ansarada-share-purchase"] },
    });
    expect(res.statusCode).toBe(409);
  });

  it("denies import into a matter the caller cannot write (404, no leak)", async () => {
    const [otherWs] = await db.insert(workspace).values({ name: "Other", region: "us-east-1" }).returning();
    const [outsider] = await db.insert(user).values({ workspaceId: otherWs.id, email: "ans-outsider@other.com", name: "Out", idpSubject: "stub|ans-outsider@other.com" }).returning();
    const otherCookie = await login(outsider.email);
    const res = await built.app.inject({
      method: "POST",
      url: "/ansarada/import",
      headers: { cookie: otherCookie },
      payload: { connectorId, matterId, roomId: "deal-room-1", file_ids: ["ansarada-share-purchase"] },
    });
    expect(res.statusCode).toBe(404);
  });
});
