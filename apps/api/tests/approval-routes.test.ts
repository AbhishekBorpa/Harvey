import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { approval, agent, run, user, workflow, workspace } from "@harvey/db";
import { eq } from "drizzle-orm";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
});

async function login(email: string) {
  const res = await built.app.inject({ method: "POST", url: "/auth/session", payload: { email } });
  const raw = res.headers["set-cookie"];
  return (Array.isArray(raw) ? raw[0] : raw)?.split(";")[0] ?? "";
}

describe("run approval gates", () => {
  it("creates a workflow run awaiting approval and requires approval before queueing", async () => {
    const [ws] = await db.insert(workspace).values({ name: "Approval W", region: "eu-central-1" }).returning();
    const [owner] = await db.insert(user).values({
      workspaceId: ws.id,
      email: "owner@firm.com",
      name: "Owner",
      idpSubject: "stub|owner@firm.com",
      role: "owner",
    }).returning();
    const [wf] = await db.insert(workflow).values({
      workspaceId: ws.id,
      name: "Client intake",
      definition: { steps: [{ name: "review", description: "Review the intake" }] },
    }).returning();

    const cookie = await login("owner@firm.com");
    const created = await built.app.inject({
      method: "POST",
      url: `/workflows/${wf.id}/runs`,
      headers: { cookie, "idempotency-key": "workflow-approval-test" },
    });
    expect(created.statusCode).toBe(202);
    expect(created.json().run.status).toBe("awaiting_approval");

    const [runRow] = await db.select().from(run).where(eq(run.id, created.json().run.id));
    expect(runRow.status).toBe("awaiting_approval");
    const gates = await db.select().from(approval).where(eq(approval.runId, runRow.id));
    expect(gates).toHaveLength(1);
    expect(gates[0].status).toBe("pending");

    const approved = await built.app.inject({
      method: "POST",
      url: `/workflows/runs/${runRow.id}/approve`,
      headers: { cookie, "idempotency-key": "workflow-approval-accept" },
    });
    expect(approved.statusCode).toBe(200);
    const [approvedRun] = await db.select().from(run).where(eq(run.id, runRow.id));
    expect(approvedRun.status).toBe("pending");
  });

  it("creates an agent run awaiting approval", async () => {
    const [ws] = await db.insert(workspace).values({ name: "Agent W", region: "us-east-1" }).returning();
    await db.insert(user).values({
      workspaceId: ws.id,
      email: "agent-owner@firm.com",
      name: "Agent Owner",
      idpSubject: "stub|agent-owner@firm.com",
      role: "owner",
    });
    const [ag] = await db.insert(agent).values({
      workspaceId: ws.id,
      name: "Review agent",
      instructions: "Review the matter",
      config: {},
      ownerId: (await db.select().from(user))[0].id,
      status: "draft",
    }).returning();
    const cookie = await login("agent-owner@firm.com");
    const created = await built.app.inject({
      method: "POST",
      url: `/agents/${ag.id}/runs`,
      headers: { cookie, "idempotency-key": "agent-approval-test" },
    });
    expect(created.statusCode).toBe(202);
    expect(created.json().run.status).toBe("awaiting_approval");
  });
});
