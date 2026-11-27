import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  auditEvent, clientMatter, document, matter, matterAcl, retentionPolicy, user, workspace,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;
let adminId: string;
let memberId: string;
let matterId: string;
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
  const [ws] = await db.insert(workspace).values({ name: "Retention Workspace", region: "eu-central-1" }).returning();
  wsId = ws.id;
  const [admin] = await db.insert(user).values({ workspaceId: wsId, email: "ret-admin@firm.com", name: "Admin", role: "admin", idpSubject: "stub|ret-admin@firm.com" }).returning();
  adminId = admin.id;
  const [member] = await db.insert(user).values({ workspaceId: wsId, email: "ret-member@firm.com", name: "Member", idpSubject: "stub|ret-member@firm.com" }).returning();
  memberId = member.id;
  const [m] = await db.insert(matter).values({ workspaceId: wsId, name: "Matter", client: "Client", number: "R-1" }).returning();
  matterId = m.id;
  await db.insert(matterAcl).values({ matterId, principalType: "user", principalId: memberId, level: "manage" });
  const [cm] = await db.insert(clientMatter).values({ workspaceId: wsId, client: "Client", name: "CM", number: "CM-1" }).returning();
  cmId = cm.id;
});

async function login(email: string) {
  const res = await built.app.inject({ method: "POST", url: "/auth/session", payload: { email } });
  return res.headers["set-cookie"] as string;
}

async function seedDoc(ageDays = 0, clientMatterId?: string) {
  const createdAt = new Date(Date.now() - ageDays * 24 * 60 * 60 * 1000);
  const [doc] = await db.insert(document).values({
    workspaceId: wsId, matterId, clientMatterId, name: `doc-${ageDays}.pdf`, mime: "application/pdf",
    size: 100, hash: `hash-${ageDays}-${Math.random()}`, currentVersion: 1, status: "ready", createdAt,
  }).returning();
  return doc;
}

describe("Retention policies", () => {
  it("estimates deletions for a proposed policy without saving it", async () => {
    const adminCookie = await login("ret-admin@firm.com");
    await seedDoc(3000); // older than 365 days
    await seedDoc(10);   // within window

    const estimate = await built.app.inject({
      method: "POST",
      url: "/retention/estimate",
      headers: { cookie: adminCookie },
      payload: { scope_type: "workspace", retention_days: 365, litigation_hold: false },
    });
    expect(estimate.statusCode).toBe(200);
    expect(estimate.json().estimate.total_documents).toBe(2);
    expect(estimate.json().estimate.eligible_for_deletion).toBe(1);
    expect(estimate.json().estimate.within_retention_window).toBe(1);

    // Nothing persisted by the estimate
    const policies = await db.select().from(retentionPolicy);
    expect(policies).toHaveLength(0);
  });

  it("saves a policy with audit and enforces it on delete using the most specific scope", async () => {
    const adminCookie = await login("ret-admin@firm.com");
    const memberCookie = await login("ret-member@firm.com");
    const oldDoc = await seedDoc(3000);

    // Workspace policy: 10 years — would block deletion of a 3000-day doc
    const wsPolicy = await built.app.inject({
      method: "PUT",
      url: "/retention/policies",
      headers: { cookie: adminCookie },
      payload: { scope_type: "workspace", retention_days: 3650, litigation_hold: false },
    });
    expect(wsPolicy.statusCode).toBe(200);
    const blocked = await built.app.inject({ method: "DELETE", url: `/documents/${oldDoc.id}`, headers: { cookie: memberCookie } });
    expect(blocked.statusCode).toBe(409);

    // Client-matter policy overrides with 30 days — deletion now allowed
    const docWithCm = await seedDoc(3000, cmId);
    const cmPolicy = await built.app.inject({
      method: "PUT",
      url: "/retention/policies",
      headers: { cookie: adminCookie },
      payload: { scope_type: "client_matter", scope_id: cmId, retention_days: 30, litigation_hold: false },
    });
    expect(cmPolicy.statusCode).toBe(200);
    const effective = await built.app.inject({
      method: "GET",
      url: `/retention/effective?matter_id=${matterId}&client_matter_id=${cmId}`,
      headers: { cookie: memberCookie },
    });
    expect(effective.json().effective.source).toBe("client_matter");
    expect(effective.json().effective.retentionDays).toBe(30);

    const allowed = await built.app.inject({ method: "DELETE", url: `/documents/${docWithCm.id}`, headers: { cookie: memberCookie } });
    expect(allowed.statusCode).toBe(200);

    const audits = await db.select().from(auditEvent)
      .where(and(eq(auditEvent.resourceType, "retention_policy")));
    expect(audits.some((a) => a.action === "retention_policy.created")).toBe(true);
  });

  it("blocks all deletions when a litigation hold is configured", async () => {
    const adminCookie = await login("ret-admin@firm.com");
    const memberCookie = await login("ret-member@firm.com");
    const doc = await seedDoc(3000);
    await built.app.inject({
      method: "PUT",
      url: "/retention/policies",
      headers: { cookie: adminCookie },
      payload: { scope_type: "workspace", retention_days: 30, litigation_hold: true },
    });
    const blocked = await built.app.inject({ method: "DELETE", url: `/documents/${doc.id}`, headers: { cookie: memberCookie } });
    expect(blocked.statusCode).toBe(409);
    const audits = await db.select().from(auditEvent)
      .where(and(eq(auditEvent.action, "document.delete_blocked")));
    expect(audits.some((a) => (a.payload as { reason?: string }).reason === "litigation_hold")).toBe(true);
  });

  it("denies non-admins and rejects cross-workspace scope ids", async () => {
    const memberCookie = await login("ret-member@firm.com");
    const denied = await built.app.inject({
      method: "PUT",
      url: "/retention/policies",
      headers: { cookie: memberCookie },
      payload: { scope_type: "workspace", retention_days: 30 },
    });
    expect(denied.statusCode).toBe(403);

    const adminCookie = await login("ret-admin@firm.com");
    const [otherWs] = await db.insert(workspace).values({ name: "Other", region: "us-east-1" }).returning();
    const [otherMatter] = await db.insert(matter).values({ workspaceId: otherWs.id, name: "Other Matter", client: "X", number: "O-1" }).returning();
    const cross = await built.app.inject({
      method: "PUT",
      url: "/retention/policies",
      headers: { cookie: adminCookie },
      payload: { scope_type: "matter", scope_id: otherMatter.id, retention_days: 30 },
    });
    expect(cross.statusCode).toBe(404);
  });
});
