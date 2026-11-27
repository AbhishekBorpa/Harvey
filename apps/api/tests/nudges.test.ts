import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  agent, libraryItem, matter, matterAcl, user, workspace, workspaceConnector,
} from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";

const db = createTestDb();
let built: BuiltApp;
let wsId: string;

beforeAll(async () => {
  await ensureTestDatabase();
  built = await buildApp({ databaseUrl: testDatabaseUrl });
});

afterAll(async () => {
  if (built) await built.app.close();
});

beforeEach(async () => {
  await truncateAll(db);
  const [ws] = await db.insert(workspace).values({ name: "Nudges Workspace", region: "eu-central-1" }).returning();
  wsId = ws.id;
  const [u] = await db.insert(user).values({ workspaceId: wsId, email: "nudge@firm.com", name: "User", idpSubject: "stub|nudge@firm.com" }).returning();
  const [m] = await db.insert(matter).values({ workspaceId: wsId, name: "Delta Supply Acquisition", client: "Delta Supply", number: "N-1" }).returning();
  await db.insert(matterAcl).values({ matterId: m.id, principalType: "user", principalId: u.id, level: "manage" });
  await db.insert(agent).values({ workspaceId: wsId, name: "Contract Review Agent", instructions: "Review contracts and indemnification clauses", status: "active", ownerId: u.id, config: {} });
  await db.insert(libraryItem).values({ workspaceId: wsId, kind: "playbook", title: "Indemnification Playbook", body: "Mutual indemnification only", publishedBy: u.id });
  await db.insert(workspaceConnector).values({ workspaceId: wsId, name: "LexisNexis", kind: "API", enabled: true });
});

async function login(email: string) {
  const res = await built.app.inject({ method: "POST", url: "/auth/session", payload: { email } });
  return res.headers["set-cookie"] as string;
}

describe("Agent nudges and routing", () => {
  it("suggests relevant matters, agents, knowledge and connectors by keyword", async () => {
    const cookie = await login("nudge@firm.com");
    const res = await built.app.inject({
      method: "POST",
      url: "/nudges/suggest",
      headers: { cookie },
      payload: { query: "review indemnification in the Delta Supply agreement" },
    });
    expect(res.statusCode).toBe(200);
    const suggestions = res.json().suggestions as Array<{ kind: string; label: string }>;
    const kinds = suggestions.map((s) => s.kind);
    expect(kinds).toContain("matter");
    expect(kinds).toContain("agent");
    expect(kinds).toContain("knowledge");
    expect(suggestions.some((s) => s.label === "Delta Supply Acquisition")).toBe(true);
    expect(suggestions.some((s) => s.label === "Contract Review Agent")).toBe(true);
  });

  it("does not suggest disabled connectors", async () => {
    const cookie = await login("nudge@firm.com");
    await db.update(workspaceConnector).set({ enabled: false }).where(eq(workspaceConnector.name, "LexisNexis"));
    const res = await built.app.inject({
      method: "POST", url: "/nudges/suggest", headers: { cookie },
      payload: { query: "LexisNexis case law" },
    });
    const suggestions = res.json().suggestions as Array<{ kind: string; label: string }>;
    expect(suggestions.some((s) => s.kind === "connector")).toBe(false);
  });

  it("returns no suggestions for out-of-scope keywords", async () => {
    const cookie = await login("nudge@firm.com");
    const res = await built.app.inject({
      method: "POST", url: "/nudges/suggest", headers: { cookie },
      payload: { query: "zzzqxx unrelated" },
    });
    expect(res.json().suggestions).toHaveLength(0);
  });
});
