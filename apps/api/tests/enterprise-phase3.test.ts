import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify from "fastify";
import {
  API_KEY_PREFIX,
  generateApiKey,
  hashApiKey,
  resolveApiKeySession,
} from "../src/modules/auth/api-keys.service";
import { buildOpenApiSpec } from "../src/openapi";
import { adminRoutes } from "../src/modules/admin/admin.routes";
import type { DbClient } from "@harvey/db";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

describe("Service API Keys (P3-29)", () => {
  it("generates prefixed keys and hashes deterministically", () => {
    const { rawKey, keyPrefix, keyHash } = generateApiKey();
    expect(rawKey.startsWith(API_KEY_PREFIX)).toBe(true);
    expect(rawKey.startsWith(keyPrefix)).toBe(true);
    expect(hashApiKey(rawKey)).toBe(keyHash);
  });

  it("resolves active API key to creating user's session and rejects expired keys", async () => {
    const { rawKey, keyHash } = generateApiKey();
    let call = 0;
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => {
            call++;
            if (call === 1) {
              return Promise.resolve([
                {
                  id: "k1",
                  workspaceId: "ws1",
                  keyHash,
                  scopes: ["matters:read"],
                  createdBy: "u1",
                  expiresAt: new Date(Date.now() + 60_000),
                },
              ]);
            }
            if (call === 2) {
              return Promise.resolve([{ id: "u1", workspaceId: "ws1", role: "member", status: "active" }]);
            }
            return {
              limit: vi.fn(async () => [{ id: "ws1", region: "eu" }]),
            };
          }),
        })),
      })),
      update: vi.fn(() => ({
        set: vi.fn(() => ({
          where: vi.fn(async () => []),
        })),
      })),
    } as unknown as DbClient;

    const session = await resolveApiKeySession({ db, rawKey, traceId: "t1" });
    expect(session?.userId).toBe("u1");
    expect(session?.workspaceId).toBe("ws1");
    expect(session?.region).toBe("eu");
    expect(session?.apiKeyScopes).toEqual(["matters:read"]);

    // Expired key fails closed
    const expiredDb = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(async () => [
            {
              id: "k2",
              workspaceId: "ws1",
              keyHash,
              scopes: [],
              createdBy: "u1",
              expiresAt: new Date(Date.now() - 10_000),
            },
          ]),
        })),
      })),
    } as unknown as DbClient;
    expect(await resolveApiKeySession({ db: expiredDb, rawKey, traceId: "t2" })).toBeNull();
  });
});

describe("Audit Export, SIEM & OpenAPI (P3-28 / P3-30)", () => {
  it("exports audit events with SHA-256 X-Audit-Digest header", async () => {
    let call = 0;
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => {
            call++;
            if (call === 1) {
              return Promise.resolve([{ id: "u1", workspaceId: "ws1", role: "admin" }]);
            }
            return {
              orderBy: vi.fn(() => ({
                limit: vi.fn(async () => [
                  {
                    id: "a1",
                    workspaceId: "ws1",
                    actorId: "u1",
                    action: "matter.created",
                    resourceType: "matter",
                    resourceId: "m1",
                    traceId: "tr1",
                    createdAt: new Date("2026-11-29T00:00:00Z"),
                  },
                ]),
              })),
            };
          }),
        })),
      })),
    } as unknown as DbClient;

    const app = Fastify();
    app.addHook("preHandler", async (req) => {
      req.session = { userId: "u1", workspaceId: "ws1", role: "admin", region: "us" } as typeof req.session;
    });
    await app.register(adminRoutes, { prefix: "/admin", db });

    const res = await app.inject({ method: "GET", url: "/admin/audit/export?format=csv" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["x-audit-digest"]).toMatch(/^sha256=[a-f0-9]{64}$/);
    expect(res.body).toContain("matter.created");
  });

  it("builds OpenAPI 3.1 spec from registered routes", () => {
    const spec = buildOpenApiSpec([
      { method: "GET", url: "/matters/:id" },
      { method: "POST", url: "/auth/api-keys" },
    ]);
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.paths["/matters/{id}"]?.["get"]).toBeDefined();
    expect(spec.paths["/auth/api-keys"]?.["post"]).toBeDefined();
  });
});
