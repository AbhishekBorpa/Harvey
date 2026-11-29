import crypto from "node:crypto";

export class StripeNotConfiguredError extends Error {
  constructor(missing: string) {
    super(`Stripe billing is not configured (missing ${missing})`);
    this.name = "StripeNotConfiguredError";
  }
}

function getStripeKey(): string {
  const key = process.env["STRIPE_SECRET_KEY"]?.trim();
  if (!key) throw new StripeNotConfiguredError("STRIPE_SECRET_KEY");
  return key;
}

export async function createStripeCheckoutSession(params: {
  workspaceId: string;
  priceId: string;
  successUrl: string;
  cancelUrl: string;
  seats?: number;
  customerEmail?: string;
}): Promise<{ id: string; url: string }> {
  const key = getStripeKey();
  const body = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": params.priceId,
    "line_items[0][quantity]": String(params.seats ?? 1),
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    "metadata[workspace_id]": params.workspaceId,
  });
  if (params.customerEmail) body.set("customer_email", params.customerEmail);

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });
  if (!res.ok) {
    throw new Error(`Stripe checkout creation failed with HTTP ${res.status}`);
  }
  const json = (await res.json()) as { id?: string; url?: string };
  if (!json.id || !json.url) {
    throw new Error("Stripe checkout response missing id or url");
  }
  return { id: json.id, url: json.url };
}

export async function createStripePortalSession(params: {
  customerId: string;
  returnUrl: string;
}): Promise<{ url: string }> {
  const key = getStripeKey();
  const body = new URLSearchParams({
    customer: params.customerId,
    return_url: params.returnUrl,
  });
  const res = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });
  if (!res.ok) {
    throw new Error(`Stripe portal creation failed with HTTP ${res.status}`);
  }
  const json = (await res.json()) as { url?: string };
  if (!json.url) throw new Error("Stripe portal response missing url");
  return { url: json.url };
}

export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
): boolean {
  const secret = process.env["STRIPE_WEBHOOK_SECRET"]?.trim();
  if (!secret || !signatureHeader) return false;

  const parts = Object.fromEntries(
    signatureHeader.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ["", ""];
    }),
  );
  const timestamp = parts["t"];
  const sig = parts["v1"];
  if (!timestamp || !sig) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
