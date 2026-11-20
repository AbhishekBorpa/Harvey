import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { matter, matterAcl, user, workspace } from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let seededMatterId: string;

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
    .values({ name: "Test Workspace", region: "eu-central-1" })
    .returning();
  const [demo] = await db
    .insert(user)
    .values({
      workspaceId: ws.id,
      email: "demo@firm.com",
      name: "Demo Partner",
      idpSubject: "stub|demo@firm.com",
    })
    .returning();
  const [m] = await db
    .insert(matter)
    .values({
      workspaceId: ws.id,
      name: "Delta Supply",
      client: "Delta Holdings Ltd",
      number: "1042-DS",
      leadUserId: demo.id,
    })
    .returning();
  await db.insert(matterAcl).values({
    matterId: m.id,
    principalType: "user",
    principalId: demo.id,
    level: "manage",
  });
  seededMatterId = m.id;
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

describe("M1 acceptance — login, list, create", () => {
  it("logs in and returns the caller", async () => {
    const { res, cookie } = await login("demo@firm.com");
    expect(res.statusCode).toBe(200);

    const me = await built.app.inject({
      method: "GET",
      url: "/auth/me",
      headers: { cookie },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toMatchObject({ email: "demo@firm.com" });
  });

  it("lists the permitted matter", async () => {
    const { cookie } = await login("demo@firm.com");
    const res = await built.app.inject({
      method: "GET",
      url: "/matters",
      headers: { cookie },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().matters).toHaveLength(1);
    expect(res.json().matters[0]).toMatchObject({ name: "Delta Supply" });
  });

  it("creates a matter, grants the creator manage, and lists it", async () => {
    const { cookie } = await login("demo@firm.com");

    const created = await built.app.inject({
      method: "POST",
      url: "/matters",
      headers: { cookie, "idempotency-key": "test-create-1" },
      payload: { name: "Smoke Test Matter", client: "Acme", number: "9999-SM" },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({ name: "Smoke Test Matter" });

    const list = await built.app.inject({
      method: "GET",
      url: "/matters",
      headers: { cookie },
    });
    expect(list.statusCode).toBe(200);
    const names = list.json().matters.map((m: { name: string }) => m.name);
    expect(names).toEqual(expect.arrayContaining(["Delta Supply", "Smoke Test Matter"]));
  });

  it("requires an Idempotency-Key on create", async () => {
    const { cookie } = await login("demo@firm.com");
    const res = await built.app.inject({
      method: "POST",
      url: "/matters",
      headers: { cookie },
      payload: { name: "No Key", client: "Acme", number: "1" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("validation_error");
  });

  it("replays a successful matter create for the same key and rejects key reuse", async () => {
    const { cookie } = await login("demo@firm.com");
    const payload = { name: "Idempotent Matter", client: "Acme", number: "IDEM-1" };
    const first = await built.app.inject({
      method: "POST",
      url: "/matters",
      headers: { cookie, "idempotency-key": "same-matter-key" },
      payload,
    });
    expect(first.statusCode).toBe(201);

    const replay = await built.app.inject({
      method: "POST",
      url: "/matters",
      headers: { cookie, "idempotency-key": "same-matter-key" },
      payload,
    });
    expect(replay.statusCode).toBe(201);
    expect(replay.json()).toEqual(first.json());

    const conflict = await built.app.inject({
      method: "POST",
      url: "/matters",
      headers: { cookie, "idempotency-key": "same-matter-key" },
      payload: { ...payload, name: "Different Matter" },
    });
    expect(conflict.statusCode).toBe(409);
    expect(conflict.json().error.code).toBe("idempotency_conflict");
  });

  it("rejects unauthenticated requests", async () => {
    const res = await built.app.inject({ method: "GET", url: "/matters" });
    expect(res.statusCode).toBe(401);
  });
});

describe("M1 acceptance — negative permissions", () => {
  it("shows a user with no ACL an empty list, not another matter", async () => {
    const { cookie } = await login("stranger@firm.com");
    const res = await built.app.inject({
      method: "GET",
      url: "/matters",
      headers: { cookie },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().matters).toEqual([]);
  });

  it("does not confirm the existence of a matter the user cannot see", async () => {
    const { cookie } = await login("stranger@firm.com");
    const read = await built.app.inject({
      method: "GET",
      url: `/matters/${seededMatterId}`,
      headers: { cookie },
    });
    expect(read.statusCode).toBe(404);

    const write = await built.app.inject({
      method: "PATCH",
      url: `/matters/${seededMatterId}`,
      headers: { cookie },
      payload: { name: "hacked" },
    });
    expect(write.statusCode).toBe(404);
  });
});
