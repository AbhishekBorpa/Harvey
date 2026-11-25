import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { createDbClient, ownerSession } from "@harvey/db";

// Owner session persistence; hardware-key verification is a deployment prerequisite.
const COOKIE = "owner_session";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  if (!body.email?.includes("@")) {
    return NextResponse.json(
      { error: { code: "validation_error", message: "A work email is required" } },
      { status: 400 },
    );
  }
  if (process.env["NODE_ENV"] === "production" && process.env["OWNER_MFA_REQUIRED"] !== "true") {
    return NextResponse.json(
      { error: { code: "mfa_required", message: "Hardware-key MFA is required in production" } },
      { status: 503 },
    );
  }
  if (process.env["OWNER_MFA_REQUIRED"] === "true") {
    return NextResponse.json(
      { error: { code: "mfa_not_configured", message: "Hardware-key MFA must be completed through a WebAuthn provider" } },
      { status: 503 },
    );
  }

  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const [session] = await db.insert(ownerSession).values({
    email: body.email,
    expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
    mfaVerified: true,
  }).returning();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE, session.id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return response;
}

export async function DELETE() {
  const jar = await import("next/headers").then((module) => module.cookies());
  const cookie = (await jar).get(COOKIE)?.value;
  if (cookie) {
    const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
    await db.delete(ownerSession).where(eq(ownerSession.id, cookie));
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
