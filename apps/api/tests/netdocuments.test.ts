import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  auditEvent, clientMatter, document, matter, matterAcl, user, workspace, workspaceConnector,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;
let matterId: string;
let connectorId: string;
let cmId: string;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  if (built) await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
  const [ws] = await db.insert(workspace).values({ name: "NetDocs Workspace", region: "eu-central-1" }).returning();
  wsId = ws.id;
  const [member] = await db.insert(user).values({ workspaceId: wsId, email: "nd-member@firm.com", name: "Member", idpSubject: "stub|nd-member@firm.com" }).returning();
  const [m] = await db.insert(matter).values({ workspaceId: wsId, name: "Deal", client: "Client", number: "ND-1" }).returning();
  matterId = m.id;
  await db.insert(matterAcl).values({ matterId, principalType: "user", principalId: member.id, level: "manage" });
  const [c] = await db.insert(workspaceConnector).values({ workspaceId: wsId, name: "NetDocuments", kind: "API", enabled: true }).returning();
  connectorId = c.id;
  const [cm] = await db.insert(clientMatter).values({ workspaceId: wsId, client: "Client", name: "Matter 1", number: "CM-1" }).returning();
  cmId = cm.id;
});

async function login(email: string) {
  const res = await built.app.inject({ method: "POST", url: "/auth/session", payload: { email } });
  return res.headers["set-cookie"] as string;
}

describe("NetDocuments bulk import", () => {
  it("browses up to 200 files and bulk-imports them with client-matter linking and audit", async () => {
    const cookie = await login("nd-member@firm.com");
    const filesRes = await built.app.inject({ method: "GET", url: "/netdocuments/folders/all/documents", headers: { cookie } });
    expect(filesRes.statusCode).toBe(200);
    const docs = filesRes.json().documents as Array<{ id: string; name: string }>;
    expect(docs.length).toBe(200);

    const selected = docs.slice(0, 60).map((d) => ({ id: d.id, clientMatterId: cmId }));
    const importRes = await built.app.inject({
      method: "POST",
      url: "/netdocuments/import",
      headers: { cookie },
      payload: { connectorId, matterId, folderId: "all", items: selected },
    });
    expect(importRes.statusCode).toBe(200);
    expect(importRes.json().syncedCount).toBe(60);
    expect(importRes.json().client_matters_linked).toBe(60);

    const linked = await db.select().from(document).where(and(
      eq(document.workspaceId, wsId),
      eq(document.matterId, matterId),
      eq(document.clientMatterId, cmId),
    ));
    expect(linked).toHaveLength(60);

    const audits = await db.select().from(auditEvent)
      .where(and(eq(auditEvent.resourceType, "connector"), eq(auditEvent.action, "netdocuments.imported")));
    expect(audits.length).toBe(1);
    expect((audits[0].payload as { client_matters_linked: number }).client_matters_linked).toBe(60);
  });

  it("rejects a cross-workspace client matter id (fail closed)", async () => {
    const cookie = await login("nd-member@firm.com");
    const [otherWs] = await db.insert(workspace).values({ name: "Other", region: "us-east-1" }).returning();
    const [otherCm] = await db.insert(clientMatter).values({ workspaceId: otherWs.id, client: "X", name: "Y" }).returning();
    const res = await built.app.inject({
      method: "POST",
      url: "/netdocuments/import",
      headers: { cookie },
      payload: { connectorId, matterId, folderId: "all", items: [{ id: "netdoc-1", clientMatterId: otherCm.id }] },
    });
    expect(res.statusCode).toBe(200);
    const doc = await db.select().from(document).where(eq(document.workspaceId, wsId)).then((r) => r[0]);
    expect(doc.clientMatterId).toBeNull();
  });

  it("rejects more than 200 documents and a disabled connector", async () => {
    const cookie = await login("nd-member@firm.com");
    const tooMany = Array.from({ length: 201 }, (_, i) => ({ id: `netdoc-${i + 1}` }));
    const over = await built.app.inject({
      method: "POST", url: "/netdocuments/import", headers: { cookie },
      payload: { connectorId, matterId, folderId: "all", items: tooMany },
    });
    expect(over.statusCode).toBe(400);

    await db.update(workspaceConnector).set({ enabled: false }).where(eq(workspaceConnector.id, connectorId));
    const disabled = await built.app.inject({
      method: "POST", url: "/netdocuments/import", headers: { cookie },
      payload: { connectorId, matterId, folderId: "all", items: [{ id: "netdoc-1" }] },
    });
    expect(disabled.statusCode).toBe(409);
  });
});
