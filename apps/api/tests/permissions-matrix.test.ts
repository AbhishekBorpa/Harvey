import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  document,
  documentVersion,
  group,
  groupMember,
  matter,
  matterAcl,
  matterWall,
  reviewTable,
  thread,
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
  if (built) await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
});

async function login(email: string): Promise<string> {
  const response = await built.app.inject({
    method: "POST",
    url: "/auth/session",
    payload: { email },
  });
  const raw = response.headers["set-cookie"];
  return (Array.isArray(raw) ? raw[0] : raw)?.split(";")[0] ?? "";
}

async function seedAcls() {
  const [ws] = await db.insert(workspace).values({ name: "ACL Workspace", region: "eu-central-1" }).returning();
  const [owner] = await db.insert(user).values({ workspaceId: ws.id, email: "acl-owner@firm.com", name: "Owner", idpSubject: "s|owner" }).returning();
  const [editor] = await db.insert(user).values({ workspaceId: ws.id, email: "acl-editor@firm.com", name: "Editor", idpSubject: "s|editor" }).returning();
  const [viewer] = await db.insert(user).values({ workspaceId: ws.id, email: "acl-viewer@firm.com", name: "Viewer", idpSubject: "s|viewer" }).returning();
  const [stranger] = await db.insert(user).values({ workspaceId: ws.id, email: "acl-stranger@firm.com", name: "Stranger", idpSubject: "s|stranger" }).returning();
  const [m] = await db.insert(matter).values({
    workspaceId: ws.id,
    name: "ACL Matter",
    client: "Client",
    number: "ACL-1",
    leadUserId: owner.id,
  }).returning();
  await db.insert(matterAcl).values([
    { matterId: m.id, principalType: "user", principalId: owner.id, level: "manage" },
    { matterId: m.id, principalType: "user", principalId: editor.id, level: "edit" },
    { matterId: m.id, principalType: "user", principalId: viewer.id, level: "view" },
  ]);
  const [doc] = await db.insert(document).values({
    workspaceId: ws.id,
    matterId: m.id,
    name: "acl-secret.pdf",
    mime: "application/pdf",
    size: 10,
    hash: "acl-hash",
    status: "ready",
  }).returning();
  await db.insert(documentVersion).values({
    documentId: doc.id,
    version: 1,
    storageKey: "/tmp/acl-secret.pdf",
    extractedText: "privileged contract text about termination and liability",
    pageCount: 1,
    createdBy: owner.id,
  });
  return {
    ws, owner, editor, viewer, stranger, matter: m, doc,
    cookies: {
      owner: await login(owner.email),
      editor: await login(editor.email),
      viewer: await login(viewer.email),
      stranger: await login(stranger.email),
    },
  };
}

describe("matter ACL level matrix", () => {
  it("enforces view / edit / manage across read and write routes", async () => {
    const { matter: m, doc, cookies } = await seedAcls();

    // viewer: read yes, write no
    expect((await built.app.inject({ method: "GET", url: `/matters/${m.id}`, headers: { cookie: cookies.viewer } })).statusCode).toBe(200);
    expect((await built.app.inject({ method: "PATCH", url: `/matters/${m.id}`, headers: { cookie: cookies.viewer }, payload: { name: "nope" } })).statusCode).toBe(404);
    expect((await built.app.inject({ method: "POST", url: "/documents", headers: { cookie: cookies.viewer, "idempotency-key": "viewer-upload" }, payload: { matter_id: m.id, name: "x.txt", mime: "text/plain", content_base64: Buffer.from("x").toString("base64") } })).statusCode).toBe(404);
    expect((await built.app.inject({ method: "DELETE", url: `/documents/${doc.id}`, headers: { cookie: cookies.viewer } })).statusCode).toBe(404);

    // editor: read + write yes, delete no
    expect((await built.app.inject({ method: "PATCH", url: `/matters/${m.id}`, headers: { cookie: cookies.editor }, payload: { name: "Edited" } })).statusCode).toBe(200);
    expect((await built.app.inject({ method: "POST", url: "/documents", headers: { cookie: cookies.editor, "idempotency-key": "editor-upload" }, payload: { matter_id: m.id, name: "y.txt", mime: "text/plain", content_base64: Buffer.from("y").toString("base64") } })).statusCode).toBe(201);
    expect((await built.app.inject({ method: "DELETE", url: `/documents/${doc.id}`, headers: { cookie: cookies.editor } })).statusCode).toBe(404);

    // owner: delete yes
    expect((await built.app.inject({ method: "DELETE", url: `/documents/${doc.id}`, headers: { cookie: cookies.owner } })).statusCode).toBe(200);
  });

  it("denies every route for a user with no ACL row", async () => {
    const { matter: m, doc, cookies } = await seedAcls();
    expect((await built.app.inject({ method: "GET", url: `/matters/${m.id}`, headers: { cookie: cookies.stranger } })).statusCode).toBe(404);
    expect((await built.app.inject({ method: "PATCH", url: `/matters/${m.id}`, headers: { cookie: cookies.stranger }, payload: { name: "nope" } })).statusCode).toBe(404);
    expect((await built.app.inject({ method: "GET", url: `/documents/${doc.id}`, headers: { cookie: cookies.stranger } })).statusCode).toBe(404);
    expect((await built.app.inject({ method: "POST", url: "/documents", headers: { cookie: cookies.stranger, "idempotency-key": "stranger-upload" }, payload: { matter_id: m.id, name: "z.txt", mime: "text/plain", content_base64: Buffer.from("z").toString("base64") } })).statusCode).toBe(404);
  });
});

describe("group-based access", () => {
  it("grants write through group membership and denies non-members", async () => {
    const { ws, editor, stranger, matter: m } = await seedAcls();
    const [g] = await db.insert(group).values({ workspaceId: ws.id, name: "Deal team", source: "local" }).returning();
    await db.insert(groupMember).values({ groupId: g.id, userId: editor.id });
    await db.insert(matterAcl).values({ matterId: m.id, principalType: "group", principalId: g.id, level: "edit" });

    const editorCookie = await login(editor.email);
    const strangerCookie = await login(stranger.email);

    expect((await built.app.inject({ method: "PATCH", url: `/matters/${m.id}`, headers: { cookie: editorCookie }, payload: { name: "Group edit" } })).statusCode).toBe(200);
    expect((await built.app.inject({ method: "PATCH", url: `/matters/${m.id}`, headers: { cookie: strangerCookie }, payload: { name: "nope" } })).statusCode).toBe(404);
  });
});

describe("counts and lists never leak restricted resources", () => {
  it("returns only permitted matters, documents, tables and drafts", async () => {
    const { ws, matter: m, doc, cookies } = await seedAcls();
    await db.insert(reviewTable).values({ workspaceId: ws.id, matterId: m.id, name: "Restricted table", columns: [], rows: [], createdBy: (await db.select().from(user).where(eq(user.email, "acl-owner@firm.com")))[0].id });

    const strangerMatters = await built.app.inject({ method: "GET", url: "/matters", headers: { cookie: cookies.stranger } });
    expect(strangerMatters.statusCode).toBe(200);
    expect(strangerMatters.json().matters).toEqual([]);

    const strangerDocs = await built.app.inject({ method: "GET", url: `/documents?matter_id=${m.id}`, headers: { cookie: cookies.stranger } });
    expect(strangerDocs.statusCode).toBe(200);
    expect(strangerDocs.json().documents).toEqual([]);

    const strangerTables = await built.app.inject({ method: "GET", url: "/review-tables", headers: { cookie: cookies.stranger } });
    expect(strangerTables.statusCode).toBe(200);
    expect(strangerTables.json().tables).toEqual([]);

    const strangerDrafts = await built.app.inject({ method: "GET", url: "/drafts", headers: { cookie: cookies.stranger } });
    expect(strangerDrafts.statusCode).toBe(200);
    expect(strangerDrafts.json().drafts).toEqual([]);

    // viewer sees the matter and its document, but not the table content
    const viewerDocs = await built.app.inject({ method: "GET", url: `/documents?matter_id=${m.id}`, headers: { cookie: cookies.viewer } });
    expect(viewerDocs.json().documents.map((row: { id: string }) => row.id)).toEqual([doc.id]);
  });

  it("retrieval returns no chunks from a restricted matter", async () => {
    const { matter: m, cookies } = await seedAcls();
    const res = await built.app.inject({
      method: "POST",
      url: "/retrieval",
      headers: { cookie: cookies.stranger, "content-type": "application/json" },
      payload: { query: "termination liability", matter_id: m.id },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().results).toEqual([]);
  });
});

describe("error responses do not leak existence", () => {
  it("returns 404 without the restricted name or id in the body", async () => {
    const { matter: m, doc, cookies } = await seedAcls();

    const matterRes = await built.app.inject({ method: "GET", url: `/matters/${m.id}`, headers: { cookie: cookies.stranger } });
    expect(matterRes.statusCode).toBe(404);
    expect(matterRes.body).not.toContain("ACL Matter");
    expect(matterRes.body).not.toContain(m.id);

    const docRes = await built.app.inject({ method: "GET", url: `/documents/${doc.id}`, headers: { cookie: cookies.stranger } });
    expect(docRes.statusCode).toBe(404);
    expect(docRes.body).not.toContain("acl-secret.pdf");
    expect(docRes.body).not.toContain(doc.id);
  });
});

describe("cross-workspace isolation", () => {
  it("denies matters, documents and threads from another workspace", async () => {
    const { matter: m, doc, cookies } = await seedAcls();
    const [otherWs] = await db.insert(workspace).values({ name: "Other WS", region: "us-east-1" }).returning();
    const [otherUser] = await db.insert(user).values({ workspaceId: otherWs.id, email: "other@firm.com", name: "Other", idpSubject: "s|other" }).returning();
    const [otherMatter] = await db.insert(matter).values({ workspaceId: otherWs.id, name: "Foreign matter", client: "C", number: "F-1" }).returning();
    const [otherDoc] = await db.insert(document).values({ workspaceId: otherWs.id, matterId: otherMatter.id, name: "foreign.pdf", mime: "application/pdf", size: 1, hash: "fh", status: "ready" }).returning();
    const [otherThread] = await db.insert(thread).values({ workspaceId: otherWs.id, userId: otherUser.id, matterId: otherMatter.id, title: "Foreign thread" }).returning();

    expect((await built.app.inject({ method: "GET", url: `/matters/${otherMatter.id}`, headers: { cookie: cookies.viewer } })).statusCode).toBe(404);
    expect((await built.app.inject({ method: "GET", url: `/documents/${otherDoc.id}`, headers: { cookie: cookies.viewer } })).statusCode).toBe(404);
    expect((await built.app.inject({ method: "GET", url: `/threads/${otherThread.id}`, headers: { cookie: cookies.viewer } })).statusCode).toBe(404);
    expect(m.id).not.toBe(otherMatter.id);
    expect(doc.id).not.toBe(otherDoc.id);
  });
});

describe("thread matter scoping", () => {
  it("hides a thread whose matter the caller cannot read", async () => {
    const { matter: m, viewer, stranger, cookies } = await seedAcls();
    const [t] = await db.insert(thread).values({ workspaceId: (await db.select().from(workspace))[0].id, userId: viewer.id, matterId: m.id, title: "Scoped" }).returning();

    expect((await built.app.inject({ method: "GET", url: `/threads/${t.id}`, headers: { cookie: cookies.stranger } })).statusCode).toBe(404);
    expect((await built.app.inject({ method: "POST", url: `/threads/${t.id}/messages`, headers: { cookie: cookies.stranger, "idempotency-key": "scoped-msg" }, payload: { content: "hello" } })).statusCode).toBe(404);
    expect((await built.app.inject({ method: "GET", url: `/threads/${t.id}/stream`, headers: { cookie: cookies.stranger } })).statusCode).toBe(404);
  });
});

describe("ethical walls", () => {
  it("denies a walled matter even to a manage-level user", async () => {
    const { ws, owner, matter: m, cookies } = await seedAcls();
    await db.insert(matterWall).values({ matterId: m.id, principalType: "user", principalId: owner.id, reason: "Conflict" });

    expect((await built.app.inject({ method: "GET", url: `/matters/${m.id}`, headers: { cookie: cookies.owner } })).statusCode).toBe(404);
    const list = await built.app.inject({ method: "GET", url: "/matters", headers: { cookie: cookies.owner } });
    expect(list.json().matters.map((row: { id: string }) => row.id)).not.toContain(m.id);
  });
});

describe("export download rechecks current permissions", () => {
  it("denies download after the caller's matter access is revoked", async () => {
    const { ws, owner, matter: m, doc, cookies } = await seedAcls();
    const [reviewer] = await db.insert(user).values({ workspaceId: ws.id, email: "acl-reviewer@firm.com", name: "Reviewer", idpSubject: "s|reviewer" }).returning();
    await db.insert(matterAcl).values({ matterId: m.id, principalType: "user", principalId: reviewer.id, level: "manage" });
    const reviewerCookie = await login(reviewer.email);

    const requested = await built.app.inject({
      method: "POST",
      url: `/documents/${doc.id}/exports`,
      headers: { cookie: cookies.owner, "idempotency-key": "recheck-export" },
      payload: { format: "txt" },
    });
    expect(requested.statusCode).toBe(202);
    const exportId = requested.json().export.id;

    const approved = await built.app.inject({ method: "POST", url: `/exports/${exportId}/approve`, headers: { cookie: reviewerCookie } });
    expect(approved.statusCode).toBe(200);

    // Revoke the owner's access, then attempt download.
    await db.delete(matterAcl).where(eq(matterAcl.principalId, owner.id));
    const denied = await built.app.inject({ method: "GET", url: `/exports/${exportId}/download`, headers: { cookie: cookies.owner } });
    expect(denied.statusCode).toBe(404);

    // The reviewer still has access.
    const allowed = await built.app.inject({ method: "GET", url: `/exports/${exportId}/download`, headers: { cookie: reviewerCookie } });
    expect(allowed.statusCode).toBe(200);
  });
});
