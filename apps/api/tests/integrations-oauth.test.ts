import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify from "fastify";
import {
  decryptOAuthToken,
  encryptOAuthToken,
  OAuthConfigError,
  signOAuthState,
  verifyOAuthState,
} from "../src/modules/integrations/oauth-crypto";
import { buildAuthorizeUrl } from "../src/modules/integrations/oauth.service";
import { integrationsRoutes } from "../src/modules/integrations/integrations.routes";
import { queryKnowledgeConnectors } from "../src/modules/threads/knowledge-connectors";
import type { DbClient } from "@harvey/db";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

describe("OAuth crypto & state (fail-closed)", () => {
  it("fails closed when OAUTH_TOKEN_ENCRYPTION_KEY is unset", () => {
    delete process.env["OAUTH_TOKEN_ENCRYPTION_KEY"];
    expect(() => encryptOAuthToken("secret-token")).toThrow(OAuthConfigError);
  });

  it("encrypts/decrypts tokens and signs/verifies OAuth state", () => {
    process.env["OAUTH_TOKEN_ENCRYPTION_KEY"] = "test-encryption-key-32-chars-min";
    const enc = encryptOAuthToken("access-token-123");
    expect(enc).not.toContain("access-token-123");
    expect(decryptOAuthToken(enc)).toBe("access-token-123");

    const state = signOAuthState({
      workspaceId: "ws1",
      userId: "u1",
      provider: "microsoft365",
      scope: "user",
      nonce: "abc",
      exp: Date.now() + 60_000,
    });
    const verified = verifyOAuthState(state);
    expect(verified.workspaceId).toBe("ws1");
    expect(verified.provider).toBe("microsoft365");
  });

  it("fails closed when Microsoft/Google OAuth client credentials are unset", () => {
    process.env["OAUTH_TOKEN_ENCRYPTION_KEY"] = "test-encryption-key-32-chars-min";
    delete process.env["MICROSOFT_CLIENT_ID"];
    delete process.env["MICROSOFT_CLIENT_SECRET"];
    expect(() =>
      buildAuthorizeUrl({ provider: "microsoft365", workspaceId: "ws1", userId: "u1", scope: "user" }),
    ).toThrow(OAuthConfigError);
  });
});

describe("integrationsRoutes", () => {
  function buildApp(role: "member" | "admin" = "member") {
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(async () => []),
        })),
      })),
    } as unknown as DbClient;

    const app = Fastify();
    app.setErrorHandler((err, _req, reply) => {
      const statusCode = (err as { statusCode?: number }).statusCode ?? 500;
      reply.status(statusCode).send({ error: { message: err.message } });
    });
    app.addHook("preHandler", async (req) => {
      req.session = {
        userId: "u1",
        workspaceId: "ws1",
        role,
        region: "us",
      } as typeof req.session;
    });
    return { app, db, register: () => app.register(integrationsRoutes, { prefix: "/integrations", db }) };
  }

  it("blocks non-admin users from initiating workspace-level OAuth", async () => {
    const { app, register } = buildApp("member");
    await register();

    const res = await app.inject({
      method: "GET",
      url: "/integrations/oauth/microsoft365/authorize?scope=workspace",
    });
    expect(res.statusCode).toBe(403);
  });

  it("returns 422 when OAuth credentials are not configured", async () => {
    process.env["OAUTH_TOKEN_ENCRYPTION_KEY"] = "test-encryption-key-32-chars-min";
    delete process.env["GOOGLE_CLIENT_ID"];
    delete process.env["GOOGLE_CLIENT_SECRET"];

    const { app, register } = buildApp("admin");
    await register();

    const res = await app.inject({
      method: "GET",
      url: "/integrations/oauth/google/authorize?scope=user",
    });
    expect(res.statusCode).toBe(422);
  });

  it("serves Word add-in XML manifest", async () => {
    const { app, register } = buildApp("member");
    await register();

    const res = await app.inject({
      method: "GET",
      url: "/integrations/microsoft365/word-manifest.xml",
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("application/xml");
    expect(res.body).toContain("<DisplayName DefaultValue=\"Harvey for Word\" />");
  });

  it("queryKnowledgeConnectors fails closed for Gmail/Drive/Teams with no cached fallback", async () => {
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(async () => [{ name: "Gmail", enabled: true }, { name: "Google Drive", enabled: true }, { name: "Teams", enabled: true }]),
        })),
      })),
    } as unknown as DbClient;

    const chunks = await queryKnowledgeConnectors({
      db,
      workspaceId: "ws1",
      userId: "u1",
      activeConnectors: ["Gmail", "Google Drive", "Teams"],
      query: "merger agreement",
    });

    expect(chunks).toEqual([]);
  });
});
