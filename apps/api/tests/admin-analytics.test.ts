import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  auditEvent,
  group,
  groupMember,
  matter,
  thread,
  message,
  user,
  workspace,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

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

  const [ws] = await db
    .insert(workspace)
    .values({ name: "Command Center Firm", region: "eu-central-1" })
    .returning();

  const [adminUser] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "admin@firm.com",
      name: "Admin Partner",
      role: "admin",
      idpSubject: "stub|admin@firm.com",
    })
    .returning();

  const [assoc] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "assoc@firm.com",
      name: "Active Associate",
      role: "member",
      idpSubject: "stub|assoc@firm.com",
    })
    .returning();

  const [m] = await db
    .insert(matter)
    .values({
      workspaceId: ws.id,
      name: "M&A Deal",
      client: "Acme",
      number: "2026-CC",
      leadUserId: adminUser.id,
    })
    .returning();

  const [t] = await db
    .insert(thread)
    .values({
      workspaceId: ws.id,
      userId: assoc.id,
      matterId: m.id,
      title: "Due diligence",
    })
    .returning();

  await db.insert(message).values({
    threadId: t.id,
    role: "user",
    content: "Summarize key risks.",
    model: "gpt-4o-mini",
  });

  const [grp] = await db
    .insert(group)
    .values({ workspaceId: ws.id, name: "M&A Practice", source: "local" })
    .returning();

  await db.insert(groupMember).values({ groupId: grp.id, userId: assoc.id });

  await db.insert(auditEvent).values([
    {
      workspaceId: ws.id,
      actorId: assoc.id,
      action: "thread.message_created",
      resourceType: "thread",
      resourceId: t.id,
      traceId: "tr-1",
      payload: {},
    },
    {
      workspaceId: ws.id,
      actorId: assoc.id,
      action: "draft.cite_checked",
      resourceType: "draft",
      resourceId: m.id,
      traceId: "tr-2",
      payload: {},
    },
  ]);
});

async function login(email: string) {
  const res = await built.app.inject({
    method: "POST",
    url: "/auth/session",
    payload: { email },
  });
  const raw = res.headers["set-cookie"];
  const cookie = (Array.isArray(raw) ? raw[0] : raw)?.split(";")[0] ?? "";
  return { res, cookie };
}

describe("Command Center Analytics (/admin/analytics)", () => {
  it("returns adoption, power users, groups, and ROI for admins and answers NL queries with audit log", async () => {
    const { cookie } = await login("admin@firm.com");

    const res = await built.app.inject({
      method: "GET",
      url: "/admin/analytics?hourlyRateUsd=500&minutesPerTask=30",
      headers: { cookie },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.analytics).toMatchObject({
      workspaceName: "Command Center Firm",
      seatsTotal: 2,
      seatsActive: 2,
      features: {
        assistantMessages: 1,
        threads: 1,
        citeChecks: 1,
      },
      roi: {
        hourlyRateUsd: 500,
        minutesPerTask: 30,
      },
    });
    expect(body.analytics.powerUsers[0]).toMatchObject({
      email: "assoc@firm.com",
      eventCount: 2,
    });
    expect(body.analytics.groupAdoption[0]).toMatchObject({
      name: "M&A Practice",
      memberCount: 1,
      eventCount: 2,
    });

    const queryRes = await built.app.inject({
      method: "POST",
      url: "/admin/analytics/query",
      headers: { cookie },
      payload: { question: "Who are our top power users?" },
    });
    expect(queryRes.statusCode).toBe(200);
    expect(queryRes.json().answer).toContain("Active Associate");

    const auditRows = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "admin.analytics_queried"));
    expect(auditRows).toHaveLength(1);
  });

  it("rejects non-admin members with 403", async () => {
    const { cookie } = await login("assoc@firm.com");

    const res = await built.app.inject({
      method: "GET",
      url: "/admin/analytics",
      headers: { cookie },
    });
    expect(res.statusCode).toBe(403);
  });
});
