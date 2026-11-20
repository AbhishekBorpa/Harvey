import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  agent,
  document,
  documentVersion,
  matter,
  matterAcl,
  thread,
  user,
  workflow,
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
  await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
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

async function seedWorkspaceWithMatter() {
  const [ws] = await db.insert(workspace).values({
    name: "Security Test Workspace",
    region: "eu-central-1",
  }).returning();
  const [owner] = await db.insert(user).values({
    workspaceId: ws.id,
    email: "owner@firm.com",
    name: "Owner",
    idpSubject: "stub|owner@firm.com",
  }).returning();
  const [viewer] = await db.insert(user).values({
    workspaceId: ws.id,
    email: "viewer@firm.com",
    name: "Viewer",
    idpSubject: "stub|viewer@firm.com",
  }).returning();
  const [matterRow] = await db.insert(matter).values({
    workspaceId: ws.id,
    name: "Restricted Matter",
    client: "Restricted Client",
    number: "SEC-1",
    leadUserId: owner.id,
  }).returning();
  await db.insert(matterAcl).values([
    {
      matterId: matterRow.id,
      principalType: "user",
      principalId: owner.id,
      level: "manage",
    },
    {
      matterId: matterRow.id,
      principalType: "user",
      principalId: viewer.id,
      level: "view",
    },
  ]);
  return { ws, owner, viewer, matter: matterRow };
}

describe("document route permissions", () => {
  it("hides document details and versions from users without matter access", async () => {
    const { ws, matter: matterRow } = await seedWorkspaceWithMatter();
    const [doc] = await db.insert(document).values({
      workspaceId: ws.id,
      matterId: matterRow.id,
      name: "privileged.pdf",
      mime: "application/pdf",
      size: 10,
      hash: "hash",
      status: "ready",
    }).returning();

    const { cookie } = await login("stranger@firm.com");

    const detail = await built.app.inject({
      method: "GET",
      url: `/documents/${doc.id}`,
      headers: { cookie },
    });
    expect(detail.statusCode).toBe(404);

    const versions = await built.app.inject({
      method: "GET",
      url: `/documents/${doc.id}/versions`,
      headers: { cookie },
    });
    expect(versions.statusCode).toBe(404);
  });

  it("allows document reads for viewers but rejects deletion", async () => {
    const { ws, matter: matterRow } = await seedWorkspaceWithMatter();
    const [doc] = await db.insert(document).values({
      workspaceId: ws.id,
      matterId: matterRow.id,
      name: "review.pdf",
      mime: "application/pdf",
      size: 10,
      hash: "hash",
      status: "ready",
    }).returning();
    await db.insert(documentVersion).values({
      documentId: doc.id,
      version: 1,
      storageKey: "/tmp/review.pdf",
      extractedText: "review text",
      pageCount: 1,
    });

    const { cookie } = await login("viewer@firm.com");

    const detail = await built.app.inject({
      method: "GET",
      url: `/documents/${doc.id}`,
      headers: { cookie },
    });
    expect(detail.statusCode).toBe(200);

    const versions = await built.app.inject({
      method: "GET",
      url: `/documents/${doc.id}/versions`,
      headers: { cookie },
    });
    expect(versions.statusCode).toBe(200);
    expect(versions.json().versions).toHaveLength(1);

    const deleted = await built.app.inject({
      method: "DELETE",
      url: `/documents/${doc.id}`,
      headers: { cookie },
    });
    expect(deleted.statusCode).toBe(404);

    const persisted = await db.select().from(document).where(eq(document.id, doc.id));
    expect(persisted).toHaveLength(1);
    expect(persisted[0].deletedAt).toBeNull();
  });

  it("allows a manage-level user to delete a document", async () => {
    const { ws, matter: matterRow } = await seedWorkspaceWithMatter();
    const [doc] = await db.insert(document).values({
      workspaceId: ws.id,
      matterId: matterRow.id,
      name: "delete.pdf",
      mime: "application/pdf",
      size: 10,
      hash: "hash",
      status: "ready",
    }).returning();

    const { cookie } = await login("owner@firm.com");
    const deleted = await built.app.inject({
      method: "DELETE",
      url: `/documents/${doc.id}`,
      headers: { cookie },
    });
    expect(deleted.statusCode).toBe(200);

    const [persisted] = await db.select().from(document);
    expect(persisted.deletedAt).not.toBeNull();
  });
});

describe("cross-workspace route isolation", () => {
  it("does not allow running an agent or workflow from another workspace", async () => {
    const { ws: firstWorkspace } = await seedWorkspaceWithMatter();
    const [otherWorkspace] = await db.insert(workspace).values({
      name: "Other Workspace",
      region: "us-east-1",
    }).returning();
    const [otherOwner] = await db.insert(user).values({
      workspaceId: otherWorkspace.id,
      email: "other-owner@firm.com",
      name: "Other Owner",
      idpSubject: "stub|other-owner@firm.com",
    }).returning();
    const [foreignAgent] = await db.insert(agent).values({
      workspaceId: otherWorkspace.id,
      name: "Foreign Agent",
      instructions: "",
      config: {},
      ownerId: otherOwner.id,
      status: "draft",
    }).returning();
    const [foreignWorkflow] = await db.insert(workflow).values({
      workspaceId: otherWorkspace.id,
      name: "Foreign Workflow",
      definition: {},
    }).returning();

    const { cookie } = await login("stranger@firm.com");

    const agentRun = await built.app.inject({
      method: "POST",
      url: `/agents/${foreignAgent.id}/runs`,
      headers: { cookie, "idempotency-key": "foreign-agent-run" },
    });
    expect(agentRun.statusCode).toBe(404);

    const workflowRun = await built.app.inject({
      method: "POST",
      url: `/workflows/${foreignWorkflow.id}/runs`,
      headers: { cookie, "idempotency-key": "foreign-workflow-run" },
    });
    expect(workflowRun.statusCode).toBe(404);

    expect(firstWorkspace.id).not.toBe(otherWorkspace.id);
  });
});

describe("thread permission changes", () => {
  it("hides a thread and rejects messages when matter access is revoked", async () => {
    const { ws, matter: matterRow, viewer } = await seedWorkspaceWithMatter();
    const [ownedThread] = await db.insert(thread).values({
      workspaceId: ws.id,
      userId: viewer.id,
      matterId: matterRow.id,
      title: "Privileged Thread",
    }).returning();

    await db.delete(matterAcl).where(eq(matterAcl.principalId, viewer.id));

    const { cookie } = await login("viewer@firm.com");

    const detail = await built.app.inject({
      method: "GET",
      url: `/threads/${ownedThread.id}`,
      headers: { cookie },
    });
    expect(detail.statusCode).toBe(404);

    const message = await built.app.inject({
      method: "POST",
      url: `/threads/${ownedThread.id}/messages`,
      headers: { cookie, "idempotency-key": "revoked-thread-message" },
      payload: { content: "secret question" },
    });
    expect(message.statusCode).toBe(404);

    const stream = await built.app.inject({
      method: "GET",
      url: `/threads/${ownedThread.id}/stream`,
      headers: { cookie },
    });
    expect(stream.statusCode).toBe(404);
  });
});
