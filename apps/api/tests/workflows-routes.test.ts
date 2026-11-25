import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { approval, auditEvent, matter, matterAcl, run, user, workflow, workspace } from "@harvey/db";
import { and, eq } from "drizzle-orm";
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

describe("workflows routes", () => {
  it("creates, updates, retrieves and deletes a workflow", async () => {
    const [ws] = await db.insert(workspace).values({ name: "WF Workspace", region: "eu-central-1" }).returning();
    await db.insert(user).values({
      workspaceId: ws.id,
      email: "lawyer@firm.com",
      name: "Associate",
      idpSubject: "stub|lawyer@firm.com",
      role: "owner",
    });

    const cookie = await login("lawyer@firm.com");

    // 1. Create workflow
    const createRes = await built.app.inject({
      method: "POST",
      url: "/workflows",
      headers: { cookie, "idempotency-key": "wf-create-1" },
      payload: {
        name: "Due Diligence Review",
        definition: {
          steps: [
            { name: "extract", description: "Extract key liabilities" },
            { name: "evaluate", description: "Assess risk score" },
          ],
        },
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json().workflow;
    expect(created.name).toBe("Due Diligence Review");
    expect(created.version).toBe(1);

    // 2. Update workflow
    const patchRes = await built.app.inject({
      method: "PATCH",
      url: `/workflows/${created.id}`,
      headers: { cookie },
      payload: {
        name: "Enhanced Due Diligence Review",
        definition: {
          steps: [
            { name: "extract", description: "Extract key liabilities" },
            { name: "evaluate", description: "Assess risk score" },
            { name: "recommend", description: "Propose mitigations" },
          ],
        },
      },
    });
    expect(patchRes.statusCode).toBe(200);
    const updated = patchRes.json().workflow;
    expect(updated.name).toBe("Enhanced Due Diligence Review");
    expect(updated.version).toBe(2);

    // Verify audit events
    const updateEvents = await db
      .select()
      .from(auditEvent)
      .where(and(eq(auditEvent.resourceId, created.id), eq(auditEvent.action, "workflow.updated")));
    expect(updateEvents).toHaveLength(1);

    // 3. Get workflow details
    const getRes = await built.app.inject({
      method: "GET",
      url: `/workflows/${created.id}`,
      headers: { cookie },
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().workflow.name).toBe("Enhanced Due Diligence Review");

    // 4. Delete workflow
    const deleteRes = await built.app.inject({
      method: "DELETE",
      url: `/workflows/${created.id}`,
      headers: { cookie },
    });
    expect(deleteRes.statusCode).toBe(204);

    const getAfterDelete = await built.app.inject({
      method: "GET",
      url: `/workflows/${created.id}`,
      headers: { cookie },
    });
    expect(getAfterDelete.statusCode).toBe(404);
  });

  it("handles run customization, matter scoping, and cancellation with reasons", async () => {
    const [ws] = await db.insert(workspace).values({ name: "WF Runs WS", region: "eu-central-1" }).returning();
    const [lawyer] = await db.insert(user).values({
      workspaceId: ws.id,
      email: "partner@firm.com",
      name: "Partner",
      idpSubject: "stub|partner@firm.com",
      role: "owner",
    }).returning();

    const [matterRow] = await db.insert(matter).values({
      workspaceId: ws.id,
      name: "Project Titan",
      client: "Titan Corp",
      number: "MAT-TITAN",
      leadUserId: lawyer.id,
    }).returning();

    await db.insert(matterAcl).values({
      matterId: matterRow.id,
      principalType: "user",
      principalId: lawyer.id,
      level: "manage",
    });

    const [wf] = await db.insert(workflow).values({
      workspaceId: ws.id,
      name: "M&A Analysis",
      definition: { steps: [{ name: "scan", description: "Scan contracts" }] },
    }).returning();

    const cookie = await login("partner@firm.com");

    // Enqueue run with matter scoping
    const runRes = await built.app.inject({
      method: "POST",
      url: `/workflows/${wf.id}/runs`,
      headers: { cookie, "idempotency-key": "wf-run-scoped" },
      payload: {
        matter_id: matterRow.id,
        input: "Focus on indemnity clauses",
        parameters: { maxRiskThreshold: 0.8 },
      },
    });
    expect(runRes.statusCode).toBe(202);
    const runId = runRes.json().run.id;
    const approvalId = runRes.json().approval.id;

    const [gate] = await db.select().from(approval).where(eq(approval.id, approvalId));
    expect(gate.status).toBe("pending");
    expect((gate.payload as any).matter_id).toBe(matterRow.id);
    expect((gate.payload as any).input).toBe("Focus on indemnity clauses");

    // Cancel in-flight/pending run
    const cancelRes = await built.app.inject({
      method: "POST",
      url: `/workflows/runs/${runId}/cancel`,
      headers: { cookie },
      payload: { reason: "Terms renegotiated" },
    });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.json().run.status).toBe("cancelled");
    expect(cancelRes.json().run.error).toBe("Terms renegotiated");

    // Gate should be rejected
    const [cancelledGate] = await db.select().from(approval).where(eq(approval.id, approvalId));
    expect(cancelledGate.status).toBe("rejected");

    // Verify cancellation audit event
    const cancelEvents = await db
      .select()
      .from(auditEvent)
      .where(and(eq(auditEvent.resourceId, runId), eq(auditEvent.action, "workflow.cancelled")));
    expect(cancelEvents).toHaveLength(1);
  });

  it("lists workspace-wide workflow runs with pagination", async () => {
    const [ws] = await db.insert(workspace).values({ name: "WF List WS", region: "eu-central-1" }).returning();
    await db.insert(user).values({
      workspaceId: ws.id,
      email: "auditor@firm.com",
      name: "Auditor",
      idpSubject: "stub|auditor@firm.com",
      role: "owner",
    });

    const [wf] = await db.insert(workflow).values({
      workspaceId: ws.id,
      name: "Compliance Audit",
      definition: {},
    }).returning();

    // Create 3 runs directly
    for (let i = 0; i < 3; i++) {
      await db.insert(run).values({
        workspaceId: ws.id,
        kind: "workflow",
        refId: wf.id,
        status: i === 0 ? "completed" : "pending",
      });
    }

    const cookie = await login("auditor@firm.com");
    const listRes = await built.app.inject({
      method: "GET",
      url: "/workflows/runs?limit=2",
      headers: { cookie },
    });
    expect(listRes.statusCode).toBe(200);
    const body = listRes.json();
    expect(body.runs).toHaveLength(2);
    expect(body.next_cursor).toBeTruthy();
  });
});
