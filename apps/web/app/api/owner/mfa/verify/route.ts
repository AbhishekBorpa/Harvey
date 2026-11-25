import { NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import {
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import {
  createDbClient,
  ownerMfaChallenge,
  ownerMfaCredential,
  ownerSession,
} from "@harvey/db";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as {
    email?: string;
    mode?: "authenticate" | "register";
    response?: unknown;
  };
  const email = body.email?.trim().toLowerCase();
  if (!email || (body.mode !== "authenticate" && body.mode !== "register") || !body.response) {
    return NextResponse.json({ error: { code: "validation_error", message: "Invalid MFA response" } }, { status: 400 });
  }

  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const [challenge] = await db.select().from(ownerMfaChallenge).where(and(
    eq(ownerMfaChallenge.email, email),
    eq(ownerMfaChallenge.kind, body.mode),
    gt(ownerMfaChallenge.expiresAt, new Date()),
  ));
  if (!challenge) {
    return NextResponse.json({ error: { code: "challenge_expired", message: "MFA challenge expired" } }, { status: 401 });
  }

  const rpID = process.env["OWNER_RP_ID"] ?? new URL(process.env["OWNER_ORIGIN"] ?? "http://localhost:3002").hostname;
  const origin = process.env["OWNER_ORIGIN"] ?? "http://localhost:3002";

  if (body.mode === "register") {
    const verification = await verifyRegistrationResponse({
      response: body.response as any,
      expectedChallenge: challenge.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
    if (!verification.verified) {
      return NextResponse.json({ error: { code: "mfa_verification_failed", message: "Security-key registration failed" } }, { status: 401 });
    }
    const credential = verification.registrationInfo.credential;
    await db.insert(ownerMfaCredential).values({
      email,
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString("base64url"),
      counter: credential.counter,
      transports: credential.transports ? credential.transports : null,
    }).onConflictDoNothing();
  } else {
    const credentialRows = await db.select().from(ownerMfaCredential).where(eq(ownerMfaCredential.email, email));
    const credentialRow = credentialRows.find((row) => row.credentialId === (body.response as any).id);
    if (!credentialRow) {
      return NextResponse.json({ error: { code: "unknown_credential", message: "Security key is not enrolled" } }, { status: 401 });
    }
    const verification = await verifyAuthenticationResponse({
      response: body.response as any,
      expectedChallenge: challenge.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: credentialRow.credentialId,
        publicKey: new Uint8Array(Buffer.from(credentialRow.publicKey, "base64url")),
        counter: credentialRow.counter,
        transports: (credentialRow.transports as string[] | null) ?? undefined,
      },
      requireUserVerification: true,
    });
    if (!verification.verified) {
      return NextResponse.json({ error: { code: "mfa_verification_failed", message: "Security-key verification failed" } }, { status: 401 });
    }
    await db.update(ownerMfaCredential).set({
      counter: verification.authenticationInfo.newCounter,
      updatedAt: new Date(),
    }).where(eq(ownerMfaCredential.id, credentialRow.id));
  }

  await db.delete(ownerMfaChallenge).where(eq(ownerMfaChallenge.id, challenge.id));
  const [session] = await db.insert(ownerSession).values({
    email,
    expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
    mfaVerified: true,
  }).returning();
  const response = NextResponse.json({ ok: true });
  response.cookies.set("owner_session", session.id, {
    httpOnly: true,
    secure: process.env["NODE_ENV"] === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return response;
}
