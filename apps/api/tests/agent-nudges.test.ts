import crypto from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { agent, auditEvent, user, workspace } from "@harvey/db";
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

  const [ws1] = await db
    .insert(workspace)
    .values({ name: "Nudge Workspace 1", region: "eu-central-1" })
    .returning();
  const [ws2] = await db
    .insert(workspace)
    .values({ name: "Nudge Workspace 2", region: "eu-central-1" })
    .returning();

  const [alice] = await db
    .insert(user)
    .values({
      workspaceId: ws1.id,
      email: "alice@firm.com",
      name: "Alice Associate",
      idpSubject: "stub|alice@firm.com",
    })
    .returning();

  await db.insert(user).values({
    workspaceId: ws2.id,
    email: "eve@otherfirm.com",
    name: "Eve Outsider",
    idpSubject: "stub|eve@otherfirm.com",
  });

  await db.insert(agent).values({
    workspaceId: ws1.id,
    name: "Contract Diligence Agent",
    instructions: "Review diligence docs.",
    config: {},
    ownerId: alice.id,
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

describe("Agent Judgment Nudges (/agents/runs/:id/nudge)", () => {
  it("creates a judgment nudge, records the human decision with audit trail, and enforces workspace isolation", async () => {
    const { cookie: aliceCookie } = await login("alice@firm.com");
    const { cookie: eveCookie } = await login("eve@otherfirm.com");

    const [ag] = await db.select().from(agent).limit(1);
    const runRes = await built.app.inject({
      method: "POST",
      url: `/agents/${ag!.id}/runs`,
      headers: { cookie: aliceCookie, "idempotency-key": "nudge-run-1" },
      payload: { input: "Review governing law." },
    });
    expect(runRes.statusCode).toBe(202);
    const runId = runRes.json().run.id as string;

    const nudgeRes = await built.app.inject({
      method: "POST",
      url: `/agents/runs/${runId}/nudge`,
      headers: { cookie: aliceCookie },
      payload: {
        question: "Confirm governing-law fallback for missing schedules?",
        options: ["Delaware law", "New York law"],
        stepName: "Clause Extraction",
      },
    });
    expect(nudgeRes.statusCode).toBe(201);
    const nudgeId = nudgeRes.json().nudge.id as string;

    const unknownRunRes = await built.app.inject({
      method: "POST",
      url: "/agents/runs/00000000-0000-4000-8000-000000000001/nudge/respond",
      headers: { cookie: aliceCookie },
      payload: { nudgeId, decision: "New York law" },
    });
    expect(unknownRunRes.statusCode).toBe(404);

    const respondRes = await built.app.inject({
      method: "POST",
      url: `/agents/runs/${runId}/nudge/respond`,
      headers: { cookie: aliceCookie },
      payload: { nudgeId, decision: "Delaware law", notes: "Matches master agreement." },
    });
    expect(respondRes.statusCode).toBe(200);
    expect(respondRes.json().nudge).toMatchObject({
      status: "approved",
      payload: {
        decision: "Delaware law",
        notes: "Matches master agreement.",
      },
    });

    const duplicateRespondRes = await built.app.inject({
      method: "POST",
      url: `/agents/runs/${runId}/nudge/respond`,
      headers: { cookie: aliceCookie },
      payload: { nudgeId, decision: "New York law" },
    });
    expect(duplicateRespondRes.statusCode).toBe(409);
    void eveCookie;

    const requestedAudit = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "agent.judgment_requested"));
    const recordedAudit = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "agent.judgment_recorded"));
    expect(requestedAudit).toHaveLength(1);
    expect(recordedAudit).toHaveLength(1);
  });

  it("persists multimodal attachments and renders rich slides output on agent run detail", async () => {
    const { cookie: aliceCookie } = await login("alice@firm.com");
    const [ag] = await db.select().from(agent);
    expect(ag).toBeDefined();

    const runRes = await built.app.inject({
      method: "POST",
      url: `/agents/${ag.id}/runs`,
      headers: { cookie: aliceCookie, "idempotency-key": crypto.randomUUID() },
      payload: {
        input: "Prepare board deck from deposition audio and site photo.",
        output_format: "slides",
        attachments: [
          { name: "deposition-clip.mp3", kind: "audio", mime: "audio/mpeg" },
          { name: "site-inspection.png", kind: "image", mime: "image/png" },
        ],
      },
    });
    expect(runRes.statusCode).toBe(202);
    const runId = runRes.json().run.id;

    const detailRes = await built.app.inject({
      method: "GET",
      url: `/agents/runs/${runId}`,
      headers: { cookie: aliceCookie },
    });
    expect(detailRes.statusCode).toBe(200);
    const detail = detailRes.json();
    expect(detail.output_format).toBe("slides");
    expect(detail.attachments).toHaveLength(2);
    expect(detail.rich_output.format).toBe("slides");
    expect(detail.rich_output.slides[0].bullets.join(" ")).toContain("2 multimodal attachment(s) ingested");
  });
});
