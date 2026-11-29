import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { eq } from "drizzle-orm";
import { z } from "zod";
import crypto from "node:crypto";
import { workspaceSubscription } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import {
  createStripeCheckoutSession,
  createStripePortalSession,
  StripeNotConfiguredError,
  verifyStripeWebhookSignature,
} from "./stripe.adapter";
import { getWorkspaceEntitlements } from "./entitlements.service";

export interface BillingRoutesOptions {
  db: DbClient;
}

const checkoutSchema = z.object({
  price_id: z.string().min(1),
  success_url: z.string().url(),
  cancel_url: z.string().url(),
  seats: z.number().int().min(1).max(10_000).optional(),
});

const portalSchema = z.object({
  return_url: z.string().url(),
});

export const billingRoutes: FastifyPluginAsync<BillingRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  function requireAdminOrOwner(request: FastifyRequest) {
    const session = requireSession(request);
    if (session.role !== "owner" && session.role !== "admin") {
      throw new AppError(ErrorCode.FORBIDDEN, "Admin or owner role required", 403, request.id);
    }
    return session;
  }

  // GET /billing/subscription
  fastify.get("/subscription", async (request) => {
    const session = requireSession(request);
    const summary = await getWorkspaceEntitlements(db, session.workspaceId);
    return {
      status: summary.status,
      plan_name: summary.planName,
      seat_limit: summary.seatLimit,
      current_period_end: summary.currentPeriodEnd,
      entitlements: summary.entitlements,
    };
  });

  // POST /billing/checkout
  fastify.post("/checkout", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireAdminOrOwner(request);
    const body = checkoutSchema.parse(request.body);

    try {
      const checkout = await createStripeCheckoutSession({
        workspaceId: session.workspaceId,
        priceId: body.price_id,
        successUrl: body.success_url,
        cancelUrl: body.cancel_url,
        seats: body.seats,
      });

      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.BILLING_CHECKOUT_CREATED,
          resourceType: "billing_checkout",
          traceId,
          payload: { session_id: checkout.id, price_id: body.price_id, seats: body.seats ?? 1 },
        },
      });

      return { checkout_session_id: checkout.id, url: checkout.url };
    } catch (err) {
      if (err instanceof StripeNotConfiguredError) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, err.message, 422, traceId);
      }
      throw err;
    }
  });

  // POST /billing/portal
  fastify.post("/portal", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireAdminOrOwner(request);
    const body = portalSchema.parse(request.body);

    const [sub] = await db
      .select()
      .from(workspaceSubscription)
      .where(eq(workspaceSubscription.workspaceId, session.workspaceId));
    if (!sub?.stripeCustomerId) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "No Stripe customer linked to this workspace", 422, traceId);
    }

    try {
      return await createStripePortalSession({
        customerId: sub.stripeCustomerId,
        returnUrl: body.return_url,
      });
    } catch (err) {
      if (err instanceof StripeNotConfiguredError) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, err.message, 422, traceId);
      }
      throw err;
    }
  });

  // POST /billing/webhooks/stripe
  fastify.post("/webhooks/stripe", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const rawBody = typeof request.body === "string" ? request.body : JSON.stringify(request.body ?? {});
    const sig = request.headers["stripe-signature"] as string | undefined;

    if (!verifyStripeWebhookSignature(rawBody, sig)) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid or unconfigured Stripe webhook signature", 401, traceId);
    }

    const event = (typeof request.body === "object" && request.body !== null ? request.body : {}) as {
      type?: string;
      data?: {
        object?: {
          id?: string;
          customer?: string;
          status?: string;
          current_period_end?: number;
          metadata?: { workspace_id?: string };
        };
      };
    };

    const obj = event.data?.object;
    const workspaceId = obj?.metadata?.workspace_id;
    if (!workspaceId) {
      return reply.status(200).send({ received: true, ignored: "missing workspace_id" });
    }

    const mappedStatus =
      obj?.status === "active"
        ? "active"
        : obj?.status === "past_due"
          ? "past_due"
          : obj?.status === "canceled" || obj?.status === "cancelled"
            ? "cancelled"
            : "trialing";

    const [existing] = await db
      .select()
      .from(workspaceSubscription)
      .where(eq(workspaceSubscription.workspaceId, workspaceId));

    const periodEnd = obj?.current_period_end ? new Date(obj.current_period_end * 1000) : null;
    const now = new Date();

    if (existing) {
      await db
        .update(workspaceSubscription)
        .set({
          status: mappedStatus,
          ...(obj?.customer ? { stripeCustomerId: obj.customer } : {}),
          ...(obj?.id ? { stripeSubscriptionId: obj.id } : {}),
          ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
          updatedAt: now,
        })
        .where(eq(workspaceSubscription.id, existing.id));
    } else {
      await db.insert(workspaceSubscription).values({
        workspaceId,
        status: mappedStatus,
        stripeCustomerId: obj?.customer ?? null,
        stripeSubscriptionId: obj?.id ?? null,
        currentPeriodEnd: periodEnd,
      });
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId,
        action: AuditAction.BILLING_WEBHOOK_RECEIVED,
        resourceType: "workspace_subscription",
        traceId,
        payload: { event_type: event.type ?? "unknown", status: mappedStatus },
      },
    });

    return reply.status(200).send({ received: true, status: mappedStatus });
  });
};
