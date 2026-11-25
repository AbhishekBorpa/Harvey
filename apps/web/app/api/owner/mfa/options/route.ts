import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
} from "@simplewebauthn/server";
import {
  createDbClient,
  ownerMfaChallenge,
  ownerMfaCredential,
} from "@harvey/db";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as { email?: string; mode?: "authenticate" | "register" };
  const email = body.email?.trim().toLowerCase();
  if (!email?.includes("@")) {
    return NextResponse.json({ error: { code: "validation_error", message: "A work email is required" } }, { status: 400 });
  }

  const allowed = process.env["OWNER_MFA_ALLOWED_EMAILS"];
  if (allowed) {
    const allowList = allowed.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
    if (!allowList.includes(email)) {
      return NextResponse.json({ error: { code: "forbidden", message: "Email is not enrolled for owner MFA" } }, { status: 403 });
    }
  }

  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const rpID = process.env["OWNER_RP_ID"] ?? new URL(process.env["OWNER_ORIGIN"] ?? "http://localhost:3002").hostname;
  const rpName = process.env["OWNER_RP_NAME"] ?? "Harvey Owner Console";
  const existing = await db.select().from(ownerMfaCredential).where(eq(ownerMfaCredential.email, email));

  if (body.mode === "register" || existing.length === 0) {
    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: email,
      userDisplayName: email,
      excludeCredentials: existing.map((credential) => ({
        id: credential.credentialId,
        transports: (credential.transports as string[] | null) ?? undefined,
      })),
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "required",
      },
    });
    await db.delete(ownerMfaChallenge).where(and(
      eq(ownerMfaChallenge.email, email),
      eq(ownerMfaChallenge.kind, "register"),
    ));
    await db.insert(ownerMfaChallenge).values({
      email,
      kind: "register",
      challenge: options.challenge,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });
    return NextResponse.json({ mode: "register", options });
  }

  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials: existing.map((credential) => ({
      id: credential.credentialId,
      transports: (credential.transports as string[] | null) ?? undefined,
    })),
    userVerification: "required",
  });
  await db.delete(ownerMfaChallenge).where(and(
    eq(ownerMfaChallenge.email, email),
    eq(ownerMfaChallenge.kind, "authenticate"),
  ));
  await db.insert(ownerMfaChallenge).values({
    email,
    kind: "authenticate",
    challenge: options.challenge,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
  return NextResponse.json({ mode: "authenticate", options });
}
