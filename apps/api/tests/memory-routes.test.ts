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
  await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);

  const [ws] = await db
    .insert(workspace)
    .values({ name: "Memory Test Workspace", region: "eu-central-1" })
    .returning();

  await db.insert(user).values([
    {
      workspaceId: ws.id,
      email: "alice@firm.com",
      name: "Alice Associate",
      idpSubject: "stub|alice@firm.com",
    },
    {
      workspaceId: ws.id,
      email: "bob@firm.com",
      name: "Bob Partner",
      idpSubject: "stub|bob@firm.com",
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

describe("Harvey Memory routes (/memory)", () => {
  it("requires Idempotency-Key on POST /memory and creates a memory with audit event", async () => {
    const { cookie } = await login("alice@firm.com");

    const missingKey = await built.app.inject({
      method: "POST",
      url: "/memory",
      headers: { cookie },
      payload: { category: "jurisdiction", content: "Default to Delaware law." },
    });
    expect(missingKey.statusCode).toBe(400);

    const created = await built.app.inject({
      method: "POST",
      url: "/memory",
      headers: { cookie, "idempotency-key": "mem-create-1" },
      payload: { category: "jurisdiction", content: "Default to Delaware law." },
    });
    expect(created.statusCode).toBe(201);
    const body = created.json();
    expect(body.memory).toMatchObject({
      category: "jurisdiction",
      content: "Default to Delaware law.",
      enabled: true,
    });

    const events = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "memory.created"));
    expect(events).toHaveLength(1);
    expect(events[0].resourceId).toBe(body.memory.id);
  });

  it("isolates memories per user (GET/PATCH/DELETE return 404 cross-user)", async () => {
    const { cookie: aliceCookie } = await login("alice@firm.com");
    const { cookie: bobCookie } = await login("bob@firm.com");

    const created = await built.app.inject({
      method: "POST",
      url: "/memory",
      headers: { cookie: aliceCookie, "idempotency-key": "mem-create-iso" },
      payload: { category: "citation", content: "Use Bluebook citations." },
    });
    expect(created.statusCode).toBe(201);
    const memoryId = created.json().memory.id as string;

    const bobList = await built.app.inject({
      method: "GET",
      url: "/memory",
      headers: { cookie: bobCookie },
    });
    expect(bobList.statusCode).toBe(200);
    expect(bobList.json().memories).toHaveLength(0);

    const bobPatch = await built.app.inject({
      method: "PATCH",
      url: `/memory/${memoryId}`,
      headers: { cookie: bobCookie },
      payload: { enabled: false },
    });
    expect(bobPatch.statusCode).toBe(404);

    const bobDelete = await built.app.inject({
      method: "DELETE",
      url: `/memory/${memoryId}`,
      headers: { cookie: bobCookie },
    });
    expect(bobDelete.statusCode).toBe(404);
  });

  it("updates and deletes own memory and writes audit events", async () => {
    const { cookie } = await login("alice@firm.com");

    const created = await built.app.inject({
      method: "POST",
      url: "/memory",
      headers: { cookie, "idempotency-key": "mem-create-crud" },
      payload: { category: "drafting", content: "Use Oxford commas." },
    });
    const memoryId = created.json().memory.id as string;

    const patched = await built.app.inject({
      method: "PATCH",
      url: `/memory/${memoryId}`,
      headers: { cookie },
      payload: { enabled: false, content: "Always use Oxford commas." },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().memory).toMatchObject({
      enabled: false,
      content: "Always use Oxford commas.",
    });

    const deleted = await built.app.inject({
      method: "DELETE",
      url: `/memory/${memoryId}`,
      headers: { cookie },
    });
    expect(deleted.statusCode).toBe(200);
    expect(deleted.json()).toMatchObject({ ok: true });

    const listAfter = await built.app.inject({
      method: "GET",
      url: "/memory",
      headers: { cookie },
    });
    expect(listAfter.json().memories).toHaveLength(0);

    const updatedEvents = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "memory.updated"));
    const deletedEvents = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "memory.deleted"));
    expect(updatedEvents).toHaveLength(1);
    expect(deletedEvents).toHaveLength(1);
  });

  it("inherits enabled user memories when creating an agent run (and excludes other users' memories)", async () => {
    const { cookie: aliceCookie } = await login("alice@firm.com");
    const { cookie: bobCookie } = await login("bob@firm.com");

    await built.app.inject({
      method: "POST",
      url: "/memory",
      headers: { cookie: aliceCookie, "idempotency-key": "mem-agent-alice" },
      payload: { category: "jurisdiction", content: "Use Delaware law." },
    });
    await built.app.inject({
      method: "POST",
      url: "/memory",
      headers: { cookie: bobCookie, "idempotency-key": "mem-agent-bob" },
      payload: { category: "jurisdiction", content: "Use English law." },
    });

    const [wsRow] = await db.select().from(workspace).limit(1);
    const [aliceRow] = await db.select().from(user).where(eq(user.email, "alice@firm.com"));
    const [ag] = await db
      .insert(agent)
      .values({
        workspaceId: wsRow!.id,
        name: "Diligence Reviewer",
        instructions: "Review contracts.",
        config: {},
        ownerId: aliceRow!.id,
      })
      .returning();

    const runRes = await built.app.inject({
      method: "POST",
      url: `/agents/${ag!.id}/runs`,
      headers: { cookie: aliceCookie, "idempotency-key": "agent-run-mem-1" },
      payload: { input: "Check liability caps." },
    });

    expect(runRes.statusCode).toBe(202);
    const payload = runRes.json().approval.payload;
    expect(payload.user_memories).toEqual([
      { category: "jurisdiction", content: "Use Delaware law." },
    ]);
  });
});
