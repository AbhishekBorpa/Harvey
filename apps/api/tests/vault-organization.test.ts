import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  auditEvent, document, matter, matterAcl, user, workspace,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;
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
  const [ws] = await db.insert(workspace).values({ name: "Org Workspace", region: "eu-central-1" }).returning();
  wsId = ws.id;
  const [u] = await db.insert(user).values({ workspaceId: wsId, email: "org@firm.com", name: "User", idpSubject: "stub|org@firm.com" }).returning();
  const [m] = await db.insert(matter).values({ workspaceId: wsId, name: "Matter", client: "Client", number: "O-1" }).returning();
  matterId = m.id;
  await db.insert(matterAcl).values({ matterId, principalType: "user", principalId: u.id, level: "manage" });
  await db.insert(document).values([
    { workspaceId: wsId, matterId, name: "Master_Services_Agreement.pdf", mime: "application/pdf", size: 100, hash: "o1", status: "ready" },
    { workspaceId: wsId, matterId, name: "Board_Resolutions.pdf", mime: "application/pdf", size: 100, hash: "o2", status: "ready" },
    { workspaceId: wsId, matterId, name: "Financial_Statements.xlsx", mime: "text/plain", size: 100, hash: "o3", status: "ready" },
  ]);
});

async function login(email: string) {
  const res = await built.app.inject({ method: "POST", url: "/auth/session", payload: { email } });
  return res.headers["set-cookie"] as string;
}

describe("Agentic Vault file organization", () => {
  it("proposes a folder structure from a plain-language description with audit", async () => {
    const cookie = await login("org@firm.com");
    const res = await built.app.inject({
      method: "POST",
      url: "/vault-organization/organize",
      headers: { cookie },
      payload: { description: "group contracts, board materials, and financials into folders" },
    });
    expect(res.statusCode).toBe(200);
    const data = res.json();
    expect(data.documentCount).toBe(3);
    const names = (data.folders as Array<{ name: string; count: number }>).map((f) => f.name);
    expect(names).toContain("Agreements & Contracts");
    expect(names).toContain("Corporate & Governance");
    expect(names).toContain("Financial & Diligence");

    const audits = await db.select().from(auditEvent)
      .where(and(eq(auditEvent.action, "vault.organized")));
    expect(audits.length).toBe(1);
    expect((audits[0].payload as { description: string }).description).toContain("group contracts");
  });

  it("only proposes folders for permitted documents", async () => {
    const [otherWs] = await db.insert(workspace).values({ name: "Other", region: "us-east-1" }).returning();
    const [outsider] = await db.insert(user).values({ workspaceId: otherWs.id, email: "org-out@other.com", name: "Out", idpSubject: "stub|org-out@other.com" }).returning();
    const [otherMatter] = await db.insert(matter).values({ workspaceId: otherWs.id, name: "Other", client: "X", number: "X-1" }).returning();
    await db.insert(document).values({ workspaceId: otherWs.id, matterId: otherMatter.id, name: "Secret_Agreement.pdf", mime: "application/pdf", size: 100, hash: "sec", status: "ready" });
    const otherCookie = await login(outsider.email);

    const res = await built.app.inject({
      method: "POST", url: "/vault-organization/organize", headers: { cookie: otherCookie },
      payload: { description: "organize everything" },
    });
    const ids = (res.json().folders as Array<{ documentIds: string[] }>).flatMap((f) => f.documentIds);
    const ourDocs = await db.select().from(document).where(eq(document.workspaceId, wsId));
    expect(ids.some((id) => ourDocs.some((d) => d.id === id))).toBe(false);
  });
});
