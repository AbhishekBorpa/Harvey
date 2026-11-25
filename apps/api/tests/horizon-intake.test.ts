import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { auditEvent, matter, matterAcl, user, workspace } from "@harvey/db";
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
    .values({ name: "Horizon & Intake Workspace", region: "eu-central-1" })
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
      name: "AI Compliance",
      client: "Acme",
      number: "2026-HZ",
      leadUserId: alice.id,
    })
    .returning();

  await db.insert(matterAcl).values({
    matterId: m.id,
    principalType: "user",
    principalId: alice.id,
    level: "manage",
  });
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

describe("Horizon Scanning (/horizon) and Intake & Triage (/intake)", () => {
  it("scans regulatory feeds and links an alert to a matter with audit logging", async () => {
    const { cookie } = await login("alice@firm.com");

    const scanRes = await built.app.inject({
      method: "POST",
      url: "/horizon/scan",
      headers: { cookie },
    });
    expect(scanRes.statusCode).toBe(200);
    const alerts = scanRes.json().alerts as Array<{ id: string; title: string }>;
    expect(alerts.length).toBeGreaterThanOrEqual(3);

    const [m] = await db.select().from(matter).limit(1);
    const patchRes = await built.app.inject({
      method: "PATCH",
      url: `/horizon/${alerts[0]!.id}`,
      headers: { cookie },
      payload: { status: "actioned", linkedMatterId: m!.id },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().alert).toMatchObject({
      status: "actioned",
      linkedMatterId: m!.id,
    });

    const audits = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "horizon.scanned"));
    expect(audits).toHaveLength(1);
  });

  it("auto-routes intake requests and converts to a permitted matter", async () => {
    const { cookie } = await login("alice@firm.com");

    const createRes = await built.app.inject({
      method: "POST",
      url: "/intake",
      headers: { cookie, "idempotency-key": "intake-create-1" },
      payload: {
        title: "GDPR Subprocessor Review",
        requesterName: "Sam Product",
        requesterEmail: "sam@acme.com",
        department: "Product",
        practiceArea: "Privacy & Data",
        urgency: "high",
        description: "Review EU subprocessor transfer addendum.",
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json().request;
    expect(created.routingQueue).toBe("Privacy & Cyber Triage");

    const convertRes = await built.app.inject({
      method: "PATCH",
      url: `/intake/${created.id}`,
      headers: { cookie },
      payload: { convertToMatter: true },
    });
    expect(convertRes.statusCode).toBe(200);
    expect(convertRes.json().request.status).toBe("converted");
    expect(convertRes.json().request.convertedMatterId).toBeTruthy();

    const intakeAudits = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "intake.converted_to_matter"));
    expect(intakeAudits).toHaveLength(1);
  });
});
