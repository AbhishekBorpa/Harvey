import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify from "fastify";
import {
  DmsAdapterNotConfiguredError,
  IManageAdapter,
  NetDocumentsAdapter,
  mapDmsRoleToMatterLevel,
  verifyDmsWebhookSignature,
} from "../src/modules/dms/dms-two-way.adapters";
import { dmsRoutes } from "../src/modules/dms/dms.routes";
import type { DbClient } from "@harvey/db";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

describe("Two-way DMS adapters (fail-closed)", () => {
  it("fails closed for iManage when credentials are unset", async () => {
    delete process.env["IMANAGE_API_URL"];
    delete process.env["IMANAGE_ACCESS_TOKEN"];
    const adapter = new IManageAdapter();
    expect(adapter.isConfigured()).toBe(false);
    await expect(
      adapter.pushDocument({ name: "NDA.docx", content: "text" }),
    ).rejects.toBeInstanceOf(DmsAdapterNotConfiguredError);
  });

  it("fails closed for NetDocuments when credentials are unset", async () => {
    delete process.env["NETDOCUMENTS_API_URL"];
    delete process.env["NETDOCUMENTS_ACCESS_TOKEN"];
    const adapter = new NetDocumentsAdapter();
    expect(adapter.isConfigured()).toBe(false);
    await expect(
      adapter.fetchAcls("matter-ext-1"),
    ).rejects.toBeInstanceOf(DmsAdapterNotConfiguredError);
  });

  it("maps external DMS roles to Harvey matter ACL levels", () => {
    expect(mapDmsRoleToMatterLevel("read")).toBe("view");
    expect(mapDmsRoleToMatterLevel("write")).toBe("edit");
    expect(mapDmsRoleToMatterLevel("admin")).toBe("manage");
  });

  it("verifies HMAC webhook signatures and fails closed when secret is unset", () => {
    delete process.env["IMANAGE_WEBHOOK_SECRET"];
    expect(verifyDmsWebhookSignature("imanage", '{"a":1}', "sha256=deadbeef")).toBe(false);

    process.env["IMANAGE_WEBHOOK_SECRET"] = "top-secret";
    const body = '{"workspace_id":"ws1"}';
    const sig = crypto.createHmac("sha256", "top-secret").update(body, "utf8").digest("hex");
    expect(verifyDmsWebhookSignature("imanage", body, `sha256=${sig}`)).toBe(true);
    expect(verifyDmsWebhookSignature("imanage", body, "sha256=wrong")).toBe(false);
  });
});

describe("dmsRoutes", () => {
  function buildApp(db: DbClient, onWebhookQueued?: (ev: unknown) => Promise<void>) {
    const app = Fastify();
    app.setErrorHandler((err, _req, reply) => {
      const statusCode = (err as { statusCode?: number }).statusCode ?? 500;
      reply.status(statusCode).send({ error: { message: err.message } });
    });
    app.addHook("preHandler", async (req) => {
      if (req.url.startsWith("/dms/webhooks/")) return;
      req.session = {
        userId: "00000000-0000-0000-0000-000000000001",
        workspaceId: "00000000-0000-0000-0000-000000000002",
        role: "admin",
        region: "us",
      } as typeof req.session;
    });
    return { app, register: () => app.register(dmsRoutes, { prefix: "/dms", db, onWebhookQueued }) };
  }

  it("rejects webhooks with 401 when signature is invalid or secret missing", async () => {
    delete process.env["IMANAGE_WEBHOOK_SECRET"];
    const db = { insert: vi.fn(() => ({ values: vi.fn(async () => []) })) } as unknown as DbClient;
    const { app, register } = buildApp(db);
    await register();

    const res = await app.inject({
      method: "POST",
      url: "/dms/webhooks/imanage",
      payload: { workspace_id: "ws1" },
    });
    expect(res.statusCode).toBe(401);
  });

  it("accepts signed webhooks with 202 and triggers queue callback", async () => {
    process.env["NETDOCUMENTS_WEBHOOK_SECRET"] = "nd-secret";
    const db = { insert: vi.fn(() => ({ values: vi.fn(async () => []) })) } as unknown as DbClient;
    const queued: unknown[] = [];
    const { app, register } = buildApp(db, async (ev) => {
      queued.push(ev);
    });
    await register();

    const payload = { workspace_id: "00000000-0000-0000-0000-000000000002", event_type: "document.updated" };
    const raw = JSON.stringify(payload);
    const sig = crypto.createHmac("sha256", "nd-secret").update(raw, "utf8").digest("hex");

    const res = await app.inject({
      method: "POST",
      url: "/dms/webhooks/netdocuments",
      headers: { "x-dms-signature": `sha256=${sig}` },
      payload,
    });

    expect(res.statusCode).toBe(202);
    expect(queued).toHaveLength(1);
  });
});
