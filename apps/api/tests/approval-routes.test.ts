import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { approval, agent, agentTrigger, run, user, workflow, workspace } from "@harvey/db";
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

  it("updates and archives an agent", async () => {
    const [ws] = await db.insert(workspace).values({ name: "Agent Life W", region: "us-east-1" }).returning();
    const [owner] = await db.insert(user).values({
      workspaceId: ws.id, email: "agent-life@firm.com", name: "AL", idpSubject: "stub|agent-life",
    }).returning();
    const [ag] = await db.insert(agent).values({
      workspaceId: ws.id, name: "Initial Agent", instructions: "Old instructions", config: {}, ownerId: owner.id, status: "draft", version: 1,
    }).returning();
    const cookie = await login("agent-life@firm.com");

    // Patch agent
    const patchRes = await built.app.inject({
      method: "PATCH",
      url: `/agents/${ag.id}`,
      headers: { cookie },
      payload: { name: "Updated Agent", instructions: "New instructions", status: "published" },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().agent).toMatchObject({
      name: "Updated Agent",
      instructions: "New instructions",
      status: "published",
      version: 2,
    });

    // Archive agent
    const deleteRes = await built.app.inject({
      method: "DELETE",
      url: `/agents/${ag.id}`,
      headers: { cookie },
    });
    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.json()).toMatchObject({ ok: true, status: "archived" });

    // Verify default list excludes archived
    const listRes = await built.app.inject({ method: "GET", url: "/agents", headers: { cookie } });
    expect(listRes.json().agents.some((a: { id: string }) => a.id === ag.id)).toBe(false);
  });

  it("manages agent triggers lifecycle (create, list, update, delete)", async () => {
    const [ws] = await db.insert(workspace).values({ name: "Trigger W", region: "eu-central-1" }).returning();
    const [owner] = await db.insert(user).values({
      workspaceId: ws.id, email: "trigger-owner@firm.com", name: "Owner", idpSubject: "stub|trigger-owner",
    }).returning();
    const [ag] = await db.insert(agent).values({
      workspaceId: ws.id, name: "Scheduled agent", instructions: "Summarise", config: {}, ownerId: owner.id, status: "published",
    }).returning();
    const cookie = await login("trigger-owner@firm.com");

    // Create trigger
    const createRes = await built.app.inject({
      method: "POST",
      url: `/agents/${ag.id}/triggers`,
      headers: { cookie, "idempotency-key": "trigger-create-1" },
      payload: { kind: "schedule", schedule: "0 9 * * 1-5", enabled: true },
    });
    expect(createRes.statusCode).toBe(201);
    const triggerId = createRes.json().trigger.id;

    // List triggers
    const listRes = await built.app.inject({ method: "GET", url: `/agents/${ag.id}/triggers`, headers: { cookie } });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().triggers).toMatchObject([{ id: triggerId, kind: "schedule", schedule: "0 9 * * 1-5", enabled: true }]);

    // Update trigger
    const updateRes = await built.app.inject({
      method: "PATCH",
      url: `/agents/${ag.id}/triggers/${triggerId}`,
      headers: { cookie },
      payload: { enabled: false, schedule: "0 18 * * *" },
    });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.json().trigger).toMatchObject({ id: triggerId, enabled: false, schedule: "0 18 * * *" });

    // Delete trigger
    const deleteRes = await built.app.inject({
      method: "DELETE",
      url: `/agents/${ag.id}/triggers/${triggerId}`,
      headers: { cookie },
    });
    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.json()).toMatchObject({ ok: true, id: triggerId });

    // Verify empty
    const verifyRes = await built.app.inject({ method: "GET", url: `/agents/${ag.id}/triggers`, headers: { cookie } });
    expect(verifyRes.json().triggers).toHaveLength(0);
  });

  it("rejects run with a custom reason and cancels in-flight run", async () => {
    const [ws] = await db.insert(workspace).values({ name: "Run Actions W", region: "us-east-1" }).returning();
    const [owner] = await db.insert(user).values({
      workspaceId: ws.id, email: "run-act@firm.com", name: "RA", idpSubject: "stub|run-act",
    }).returning();
    const [ag] = await db.insert(agent).values({
      workspaceId: ws.id, name: "Cancellable Agent", instructions: "Do work", config: {}, ownerId: owner.id, status: "published",
    }).returning();
    const cookie = await login("run-act@firm.com");

    // Create run 1
    const run1Res = await built.app.inject({
      method: "POST",
      url: `/agents/${ag.id}/runs`,
      headers: { cookie, "idempotency-key": "run-act-1" },
    });
    expect(run1Res.statusCode).toBe(202);
    const run1Id = run1Res.json().run.id;

    // Reject with reason
    const rejectRes = await built.app.inject({
      method: "POST",
      url: `/agents/runs/${run1Id}/reject`,
      headers: { cookie },
      payload: { reason: "Budget exceeded" },
    });
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.json().run.status).toBe("cancelled");
    expect(rejectRes.json().run.error).toBe("Budget exceeded");

    // Create run 2 and approve
    const run2Res = await built.app.inject({
      method: "POST",
      url: `/agents/${ag.id}/runs`,
      headers: { cookie, "idempotency-key": "run-act-2" },
    });
    const run2Id = run2Res.json().run.id;
    await built.app.inject({ method: "POST", url: `/agents/runs/${run2Id}/approve`, headers: { cookie } });

    // Cancel in-flight run 2
    const cancelRes = await built.app.inject({
      method: "POST",
      url: `/agents/runs/${run2Id}/cancel`,
      headers: { cookie },
      payload: { reason: "User aborted" },
    });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.json().run.status).toBe("cancelled");

    // Query workspace runs
    const listRunsRes = await built.app.inject({
      method: "GET",
      url: `/agents/runs?status=cancelled&limit=10`,
      headers: { cookie },
    });
    expect(listRunsRes.statusCode).toBe(200);
    expect(listRunsRes.json().runs.length).toBeGreaterThanOrEqual(2);
  });
});
