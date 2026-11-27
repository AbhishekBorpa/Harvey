import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { approval, agent, run, runStep, auditEvent, user, workspace, matter, matterAcl, document, documentVersion, workflow } from "@harvey/db";
import { createTestDb, ensureTestDatabase, truncateAll } from "@harvey/testing";
import { executeRun } from "./index";

const previousNodeEnv = process.env["NODE_ENV"];

const db = createTestDb();

beforeAll(async () => {
  await ensureTestDatabase();
});

beforeEach(async () => {
  await truncateAll(db);
});

describe("executeRun approval gate", () => {
  it("fails closed when a run has no approved gate", async () => {
    const [ws] = await db.insert(workspace).values({ name: "Runner W", region: "eu-central-1" }).returning();
    const [owner] = await db.insert(user).values({
      workspaceId: ws.id,
      email: "owner@firm.com",
      name: "Owner",
      idpSubject: "stub|owner",
    }).returning();
    const [ag] = await db.insert(agent).values({
      workspaceId: ws.id,
      name: "Test agent",
      instructions: "Test instructions",
      config: {},
      ownerId: owner.id,
      status: "draft",
    }).returning();
    const [runRow] = await db.insert(run).values({
      workspaceId: ws.id,
      kind: "agent",
      refId: ag.id,
      status: "pending",
    }).returning();
    await db.insert(approval).values({
      runId: runRow.id,
      action: "execute_agent",
      payload: {},
      status: "pending",
    });

    await expect(executeRun(db, runRow.id)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("preserves the run pending state instead of adding a run step", async () => {
    const [ws] = await db.insert(workspace).values({ name: "Runner W2", region: "us-east-1" }).returning();
    const [owner] = await db.insert(user).values({
      workspaceId: ws.id,
      email: "owner2@firm.com",
      name: "Owner",
      idpSubject: "stub|owner2",
    }).returning();
    const [ag] = await db.insert(agent).values({
      workspaceId: ws.id,
      name: "Test agent",
      instructions: "Test instructions",
      config: {},
      ownerId: owner.id,
      status: "draft",
    }).returning();
    const [runRow] = await db.insert(run).values({
      workspaceId: ws.id,
      kind: "agent",
      refId: ag.id,
      status: "pending",
    }).returning();

    await expect(executeRun(db, runRow.id)).rejects.toMatchObject({ statusCode: 409 });
    const [persisted] = await db.select().from(run).where(eq(run.id, runRow.id));
    expect(persisted.status).toBe("awaiting_approval");
  });

  it("fails an approved run cleanly when no model provider is configured", async () => {
    process.env["NODE_ENV"] = "test";
    const [ws] = await db.insert(workspace).values({ name: "Approved W", region: "eu-central-1" }).returning();
    const [owner] = await db.insert(user).values({
      workspaceId: ws.id,
      email: "approved-owner@firm.com",
      name: "Approved Owner",
      idpSubject: "stub|approved-owner",
    }).returning();
    const [matterRow] = await db.insert(matter).values({
      workspaceId: ws.id,
      name: "Approved Matter",
      client: "Approved Client",
      number: "APP-1",
      leadUserId: owner.id,
    }).returning();
    await db.insert(matterAcl).values({
      matterId: matterRow.id,
      principalType: "user",
      principalId: owner.id,
      level: "manage",
    });
    const [doc] = await db.insert(document).values({
      workspaceId: ws.id,
      matterId: matterRow.id,
      name: "source.txt",
      mime: "text/plain",
      size: 20,
      hash: "approved-hash",
      status: "ready",
    }).returning();
    await db.insert(documentVersion).values({
      documentId: doc.id,
      version: 1,
      storageKey: "approved/source.txt",
      extractedText: "Approved source text.",
      pageCount: 1,
      createdBy: owner.id,
    });
    const [ag] = await db.insert(agent).values({
      workspaceId: ws.id,
      name: "Approved Agent",
      instructions: "Summarize the approved source.",
      config: {},
      ownerId: owner.id,
      status: "published",
    }).returning();
    const [runRow] = await db.insert(run).values({
      workspaceId: ws.id,
      kind: "agent",
      refId: ag.id,
      status: "pending",
    }).returning();
    await db.insert(approval).values({
      runId: runRow.id,
      action: "execute_agent",
      payload: { agent_id: ag.id },
      status: "approved",
      decidedBy: owner.id,
      decidedAt: new Date(),
    });

    process.env["NODE_ENV"] = "production";
    delete process.env["ANTHROPIC_API_KEY"];
    delete process.env["OPENAI_API_KEY"];
    await expect(executeRun(db, runRow.id)).rejects.toThrow("Model provider is not configured");
    const [persisted] = await db.select().from(run).where(eq(run.id, runRow.id));
    expect(persisted.status).toBe("failed");
    if (previousNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = previousNodeEnv;
  });

  it("writes start and completion audit events for a workflow run", async () => {
    process.env["NODE_ENV"] = "test";
    process.env["OPENAI_API_KEY"] = "test-openai-key";
    const [ws] = await db.insert(workspace).values({ name: "Lifecycle W", region: "eu-central-1" }).returning();
    const [owner] = await db.insert(user).values({
      workspaceId: ws.id, email: "lifecycle@firm.com", name: "Owner", idpSubject: "stub|lifecycle",
    }).returning();
    const [wf] = await db.insert(workflow).values({
      workspaceId: ws.id, name: "Steps", definition: { steps: [{ name: "review", description: "Review" }] },
    }).returning();
    const [runRow] = await db.insert(run).values({
      workspaceId: ws.id, kind: "workflow", refId: wf.id, status: "pending",
    }).returning();
    await db.insert(approval).values({
      runId: runRow.id, action: "execute_workflow", payload: {}, status: "approved",
      decidedBy: owner.id, decidedAt: new Date(),
    });

    await executeRun(db, runRow.id);

    const [persisted] = await db.select().from(run).where(eq(run.id, runRow.id));
    expect(persisted.status).toBe("completed");
    expect(persisted.finishedAt).not.toBeNull();
    const steps = await db.select().from(runStep).where(eq(runStep.runId, runRow.id));
    expect(steps.length).toBeGreaterThan(0);
    const events = await db.select().from(auditEvent).where(eq(auditEvent.resourceId, runRow.id));
    const actions = events.map((e) => e.action);
    expect(actions).toContain("workflow.run_started");
    expect(actions).toContain("job.completed");
    if (previousNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = previousNodeEnv;
    delete process.env["OPENAI_API_KEY"];
    vi.restoreAllMocks();
  });
});
