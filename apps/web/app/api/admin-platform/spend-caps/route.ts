import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { adminAudit, createDbClient, ownerSession, spendCap } from "@harvey/db";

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
  const body = await request.json().catch(() => null) as { tenantId?: string; cap?: number; reason?: string } | null;
  if (!body?.tenantId || !body.cap || body.cap <= 0 || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Tenant, cap, and reason are required" } }, { status: 400 });
  }
  await db.insert(spendCap).values({
    tenantId: body.tenantId,
    period: "monthly",
    limitUsd: String(body.cap),
    action: "warn",
  }).onConflictDoNothing();
  await db.insert(adminAudit).values({
    actorId: owner.email,
    action: "spend_cap.updated",
    targetType: "tenant",
    targetId: body.tenantId,
    reason: body.reason.trim(),
    payload: { limit_usd: body.cap },
    traceId: crypto.randomUUID(),
  });
  return NextResponse.json({ ok: true });
}
