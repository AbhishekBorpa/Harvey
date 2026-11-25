import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { auditEvent, user, workspace, workspaceConfig } from "@harvey/db";
import { createTestDb, ensureTestDatabase, testDatabaseUrl, truncateAll } from "@harvey/testing";
import { buildApp, type BuiltApp } from "../src/server";
import { isIpAllowed } from "../src/middleware/ip-allowlist";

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

  const [ws] = await db
    .insert(workspace)
    .values({ name: "IP Security Workspace", region: "eu-central-1" })
    .returning();

  await db.insert(user).values({
    workspaceId: ws.id,
    email: "alice@firm.com",
    name: "Alice Associate",
    idpSubject: "stub|alice@firm.com",
  });

  await db.insert(workspaceConfig).values({
    workspaceId: ws.id,
    security: { ip_allowlist: "10.20.0.0/16, 203.0.113.5" },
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

describe("Workspace IP Allow-List Enforcement", () => {
  it("matches exact IPv4 and CIDR ranges accurately", () => {
    expect(isIpAllowed("10.20.5.12", "10.20.0.0/16, 203.0.113.5")).toBe(true);
    expect(isIpAllowed("203.0.113.5", "10.20.0.0/16, 203.0.113.5")).toBe(true);
    expect(isIpAllowed("10.21.5.12", "10.20.0.0/16, 203.0.113.5")).toBe(false);
    expect(isIpAllowed("198.51.100.2", "")).toBe(true);
  });

  it("allows requests from allow-listed IPs and blocks non-allow-listed IPs with 403 + audit", async () => {
    const { cookie } = await login("alice@firm.com");

    const allowedRes = await built.app.inject({
      method: "GET",
      url: "/me",
      headers: { cookie, "x-forwarded-for": "10.20.42.9" },
    });
    expect(allowedRes.statusCode).toBe(200);

    const blockedRes = await built.app.inject({
      method: "GET",
      url: "/me",
      headers: { cookie, "x-forwarded-for": "198.51.100.99" },
    });
    expect(blockedRes.statusCode).toBe(403);

    const blockedAudits = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "auth.ip_blocked"));
    expect(blockedAudits).toHaveLength(1);
    expect(blockedAudits[0].payload).toMatchObject({ client_ip: "198.51.100.99" });
  });
});
