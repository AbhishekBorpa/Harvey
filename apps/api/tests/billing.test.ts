import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify from "fastify";
import {
  createStripeCheckoutSession,
  StripeNotConfiguredError,
  verifyStripeWebhookSignature,
} from "../src/modules/billing/stripe.adapter";
import {
  EntitlementBlockedError,
  requireEntitlement,
} from "../src/modules/billing/entitlements.service";
import { billingRoutes } from "../src/modules/billing/billing.routes";
import type { DbClient } from "@harvey/db";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

describe("Stripe adapter & entitlements", () => {
  it("fails closed when STRIPE_SECRET_KEY is unset", async () => {
    delete process.env["STRIPE_SECRET_KEY"];
    await expect(
      createStripeCheckoutSession({
        workspaceId: "ws1",
        priceId: "price_123",
        successUrl: "https://app.example.com/ok",
        cancelUrl: "https://app.example.com/cancel",
      }),
    ).rejects.toBeInstanceOf(StripeNotConfiguredError);
  });

  it("verifies Stripe webhook signatures and fails closed when secret unset", () => {
    delete process.env["STRIPE_WEBHOOK_SECRET"];
    expect(verifyStripeWebhookSignature("{}", "t=123,v1=abc")).toBe(false);

    process.env["STRIPE_WEBHOOK_SECRET"] = "whsec_test";
    const body = '{"type":"customer.subscription.updated"}';
    const ts = "1700000000";
    const sig = crypto.createHmac("sha256", "whsec_test").update(`${ts}.${body}`, "utf8").digest("hex");
    expect(verifyStripeWebhookSignature(body, `t=${ts},v1=${sig}`)).toBe(true);
    expect(verifyStripeWebhookSignature(body, `t=${ts},v1=wrong`)).toBe(false);
  });

  it("defaults to Trial when no subscription row exists, and blocks cancelled subscriptions", async () => {
    const emptyDb = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(async () => []),
        })),
      })),
    } as unknown as DbClient;

    const trial = await requireEntitlement({ db: emptyDb, workspaceId: "ws1", featureKey: "vault" });
    expect(trial.planName).toBe("Trial");

    const cancelledDb = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(async () => [
            { id: "sub-1", workspaceId: "ws1", planId: null, status: "cancelled", seatLimit: 5 },
          ]),
        })),
      })),
      insert: vi.fn(() => ({ values: vi.fn(async () => []) })),
    } as unknown as DbClient;

    await expect(
      requireEntitlement({ db: cancelledDb, workspaceId: "ws1", featureKey: "vault" }),
    ).rejects.toBeInstanceOf(EntitlementBlockedError);
  });
});

describe("billingRoutes", () => {
  it("rejects unsigned Stripe webhooks with 401", async () => {
    delete process.env["STRIPE_WEBHOOK_SECRET"];
    const db = {} as unknown as DbClient;
    const app = Fastify();
    app.setErrorHandler((err, _req, reply) => {
      reply.status((err as { statusCode?: number }).statusCode ?? 500).send({ error: { message: err.message } });
    });
    await app.register(billingRoutes, { prefix: "/billing", db });

    const res = await app.inject({
      method: "POST",
      url: "/billing/webhooks/stripe",
      payload: { type: "customer.subscription.updated" },
    });
    expect(res.statusCode).toBe(401);
  });
});
