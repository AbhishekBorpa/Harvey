import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { adminAudit, createDbClient, ownerSession, tenant, tenantOverride } from "@harvey/db";

const COOKIE = "owner_session";

export async function POST(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get(COOKIE)?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "Owner session required" } }, { status: 401 });
  }
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const [session] = await db.select().from(ownerSession).where(and(
    eq(ownerSession.id, sessionId),
    eq(ownerSession.mfaVerified, true),
    gt(ownerSession.expiresAt, new Date()),
  ));
  if (!session) {
    return NextResponse.json({ error: { code: "unauthorized", message: "Owner session expired" } }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as {
    tenantId?: string;
    key?: string;
    value?: string;
    expiresAt?: string;
    reason?: string;
  } | null;

  if (!body?.tenantId?.trim() || !body.key?.trim() || !body.value?.trim() || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Tenant, key, value, and reason are required" } }, { status: 400 });
  }

  const [t] = await db.select().from(tenant).where(eq(tenant.id, body.tenantId.trim()));
  if (!t) {
    return NextResponse.json({ error: { code: "not_found", message: "Tenant not found" } }, { status: 404 });
  }

  const [row] = await db.insert(tenantOverride).values({
    tenantId: t.id,
    key: body.key.trim(),
    value: body.value.trim(),
    reason: body.reason.trim(),
    expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
    createdBy: session.email,
  }).returning();

  await db.insert(adminAudit).values({
    actorId: session.email,
    action: "tenant_override.created",
    targetType: "tenant",
    targetId: t.id,
    reason: body.reason.trim(),
    payload: { key: row.key, value: row.value, expiresAt: row.expiresAt },
    traceId: crypto.randomUUID(),
  });

  return NextResponse.json({ override: row }, { status: 201 });
}
