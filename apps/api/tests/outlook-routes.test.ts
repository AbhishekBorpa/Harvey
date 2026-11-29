import crypto from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { auditEvent, document, matter, matterAcl, user, workspace } from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let aliceMatterId: string;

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
    .values({ name: "Outlook Workspace", region: "eu-central-1" })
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

  const [viewer] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "viewer@firm.com",
      name: "Viewer Associate",
      idpSubject: "stub|viewer@firm.com",
    })
    .returning();

  await db.insert(user).values({
    workspaceId: ws.id,
    email: "bob@firm.com",
    name: "Bob Outsider",
    idpSubject: "stub|bob@firm.com",
  });

  const [m] = await db
    .insert(matter)
    .values({
      workspaceId: ws.id,
      name: "Acme Cloud MSA",
      client: "Acme Corp",
      number: "2026-OL",
      leadUserId: alice.id,
    })
    .returning();
  aliceMatterId = m.id;

  await db.insert(matterAcl).values([
    {
      matterId: m.id,
      principalType: "user",
      principalId: alice.id,
      level: "manage",
    },
    {
      matterId: m.id,
      principalType: "user",
      principalId: viewer.id,
      level: "view",
    },
  ]);
});

async function login(email: string) {
  const res = await built.app.inject({
    method: "POST",
    url: "/auth/session",
    payload: { email },
  });
  expect(res.statusCode).toBe(200);
  const setCookie = res.headers["set-cookie"];
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  return String(raw).split(";")[0];
}

describe("Outlook Add-in routes", () => {
  it("summarizes an email thread, prepares a meeting brief, saves to Vault, and writes audit events", async () => {
    const cookie = await login("alice@firm.com");

    const sumRes = await built.app.inject({
      method: "POST",
      url: "/outlook/summarize",
      headers: { cookie },
      payload: {
        subject: "Re: Acme Cloud MSA — Liability Cap",
        sender: "counsel@acmecloud.com",
        recipients: "alice@firm.com",
        body: "Please confirm by Friday EOD whether your client accepts the revised 12-month liability cap and 30-day termination notice.",
        matterId: aliceMatterId,
      },
    });
    expect(sumRes.statusCode).toBe(200);
    const sumBody = sumRes.json();
    expect(sumBody.summary).toContain("Acme Cloud MSA");
    expect(sumBody.actionItems.length).toBeGreaterThan(0);
    expect(sumBody.risksAndDeadlines.length).toBeGreaterThan(0);
    expect(sumBody.matterContext.id).toBe(aliceMatterId);
    expect(typeof sumBody.suggestedReply).toBe("string");
    expect(sumBody.suggestedReply.length).toBeGreaterThan(10);

    const prepRes = await built.app.inject({
      method: "POST",
      url: "/outlook/meeting-prep",
      headers: { cookie },
      payload: {
        meetingTitle: "Acme Cloud Final Turn",
        attendees: ["counsel@acmecloud.com", "alice@firm.com"],
        agenda: "Review liability cap and GDPR DPA before Friday closing deadline.",
        matterId: aliceMatterId,
      },
    });
    expect(prepRes.statusCode).toBe(200);
    const prepBody = prepRes.json();
    expect(prepBody.brief).toContain("Acme Cloud Final Turn");
    expect(prepBody.talkingPoints.length).toBeGreaterThan(0);

    const saveRes = await built.app.inject({
      method: "POST",
      url: "/outlook/save-to-vault",
      headers: {
        cookie,
        "idempotency-key": crypto.randomUUID(),
      },
      payload: {
        matterId: aliceMatterId,
        subject: "Re: Acme Cloud MSA — Liability Cap",
        sender: "counsel@acmecloud.com",
        recipients: "alice@firm.com",
        body: "Please confirm by Friday EOD whether your client accepts the revised 12-month liability cap.",
        mode: "email",
      },
    });
    expect(saveRes.statusCode).toBe(201);
    const saveBody = saveRes.json();
    expect(saveBody.document.matterId).toBe(aliceMatterId);
    expect(saveBody.document.version).toBe(1);

    const [docRow] = await db.select().from(document).where(eq(document.id, saveBody.document.id));
    expect(docRow).toBeDefined();
    expect(docRow.documentType).toBe("correspondence");

    const events = await db.select().from(auditEvent);
    const actions = events.map((e) => e.action);
    expect(actions).toContain("outlook.summarized");
    expect(actions).toContain("outlook.meeting_prep");
    expect(actions).toContain("outlook.saved_to_vault");
  });

  it("enforces matter read and write permissions and fails with 404 for unauthorized callers", async () => {
    const bobCookie = await login("bob@firm.com");

    const bobSum = await built.app.inject({
      method: "POST",
      url: "/outlook/summarize",
      headers: { cookie: bobCookie },
      payload: {
        subject: "Unauthorized probe",
        sender: "bob@firm.com",
        body: "Trying to read Alice matter.",
        matterId: aliceMatterId,
      },
    });
    expect(bobSum.statusCode).toBe(404);

    const bobPrep = await built.app.inject({
      method: "POST",
      url: "/outlook/meeting-prep",
      headers: { cookie: bobCookie },
      payload: {
        meetingTitle: "Unauthorized prep",
        matterId: aliceMatterId,
      },
    });
    expect(bobPrep.statusCode).toBe(404);

    const bobSave = await built.app.inject({
      method: "POST",
      url: "/outlook/save-to-vault",
      headers: {
        cookie: bobCookie,
        "idempotency-key": crypto.randomUUID(),
      },
      payload: {
        matterId: aliceMatterId,
        subject: "Unauthorized save",
        sender: "bob@firm.com",
        body: "Should fail.",
        mode: "email",
      },
    });
    expect(bobSave.statusCode).toBe(404);

    // Viewer can summarize (read), but cannot save-to-vault (write)
    const viewerCookie = await login("viewer@firm.com");
    const viewerSum = await built.app.inject({
      method: "POST",
      url: "/outlook/summarize",
      headers: { cookie: viewerCookie },
      payload: {
        subject: "Viewer read",
        sender: "counsel@acmecloud.com",
        body: "Please review.",
        matterId: aliceMatterId,
      },
    });
    expect(viewerSum.statusCode).toBe(200);

    const viewerSave = await built.app.inject({
      method: "POST",
      url: "/outlook/save-to-vault",
      headers: {
        cookie: viewerCookie,
        "idempotency-key": crypto.randomUUID(),
      },
      payload: {
        matterId: aliceMatterId,
        subject: "Viewer write attempt",
        sender: "viewer@firm.com",
        body: "Should be blocked.",
        mode: "email",
      },
    });
    expect(viewerSave.statusCode).toBe(404);
  });
});
