import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { createDbClient, ownerSession, supportSession } from "@harvey/db";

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
  const body = await request.json().catch(() => null) as {
    tenantId?: string;
    scope?: "read" | "full";
    reason?: string;
    durationHours?: number;
  } | null;
  if (!body?.tenantId || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Tenant and reason are required" } }, { status: 400 });
  }
  const hours = Math.min(4, Math.max(1, body.durationHours ?? 1));
  const [row] = await db.insert(supportSession).values({
    tenantId: body.tenantId,
    requestedBy: owner.email,
    scope: body.scope ?? "read",
    reason: body.reason.trim(),
    status: "requested",
    expiresAt: new Date(Date.now() + hours * 3_600_000),
  }).returning();
  return NextResponse.json({ session: row }, { status: 201 });
}
