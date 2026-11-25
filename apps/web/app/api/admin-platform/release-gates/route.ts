import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { adminAudit, createDbClient, ownerSession, releaseGate } from "@harvey/db";

export async function POST(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("owner_session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "Owner session required" } }, { status: 401 });
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const [owner] = await db.select().from(ownerSession).where(and(
    eq(ownerSession.id, sessionId),
    eq(ownerSession.mfaVerified, true),
    gt(ownerSession.expiresAt, new Date()),
  ));
  if (!owner) return NextResponse.json({ error: { code: "unauthorized", message: "Owner session expired" } }, { status: 401 });
  const body = await request.json() as { id?: string; action?: "hold" | "release"; heldFor?: Array<{ type: "tenant" | "region"; ref: string }>; reason?: string };
  if (!body.id || !body.action || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Release, action, and reason are required" } }, { status: 400 });
  }
  const [existing] = await db.select().from(releaseGate).where(eq(releaseGate.id, body.id));
  if (!existing) return NextResponse.json({ error: { code: "not_found", message: "Release not found" } }, { status: 404 });
  await db.update(releaseGate).set({
    status: body.action === "hold" ? "gated" : "released",
    heldFor: body.action === "hold" ? body.heldFor ?? [] : [],
    rollout: body.action === "release" ? 100 : existing.rollout,
    notes: body.reason.trim(),
    updatedAt: new Date(),
  }).where(eq(releaseGate.id, existing.id));
  await db.insert(adminAudit).values({
    actorId: owner.email,
    action: body.action === "hold" ? "release.held" : "release.released",
    targetType: "release",
    targetId: existing.id,
    reason: body.reason.trim(),
    payload: { version: existing.version, heldFor: body.heldFor ?? [] },
    traceId: crypto.randomUUID(),
  });
  return NextResponse.json({ ok: true });
}
