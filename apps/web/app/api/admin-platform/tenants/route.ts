import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { adminAudit, createDbClient, ownerSession, plan, tenant } from "@harvey/db";

const COOKIE = "owner_session";

export async function POST(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get(COOKIE)?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "Owner session required" } }, { status: 401 });
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const [session] = await db.select().from(ownerSession).where(and(
    eq(ownerSession.id, sessionId),
    eq(ownerSession.mfaVerified, true),
    gt(ownerSession.expiresAt, new Date()),
  ));
  if (!session) return NextResponse.json({ error: { code: "unauthorized", message: "Owner session expired" } }, { status: 401 });

  const body = await request.json().catch(() => null) as {
    name?: string;
    slug?: string;
    region?: string;
    plan?: string;
    reason?: string;
  } | null;
  if (!body?.name?.trim() || !body.slug?.trim() || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Name, slug, and reason are required" } }, { status: 400 });
  }
  const [planRow] = await db.select().from(plan).where(eq(plan.name, body.plan ?? "Trial"));
  const [existing] = await db.select().from(tenant).where(eq(tenant.slug, body.slug.trim()));
  if (existing) return NextResponse.json({ error: { code: "conflict", message: "Tenant slug already exists" } }, { status: 409 });

  const [row] = await db.insert(tenant).values({
    name: body.name.trim(),
    slug: body.slug.trim(),
    region: body.region ?? "eu-west-1",
    planId: planRow?.id,
    status: "trial",
  }).returning();
  await db.insert(adminAudit).values({
    actorId: session.email,
    action: "tenant.created",
    targetType: "tenant",
    targetId: row.id,
    reason: body.reason.trim(),
    payload: { name: row.name, slug: row.slug, region: row.region, plan: body.plan },
    traceId: crypto.randomUUID(),
  });
  return NextResponse.json({ tenant: row }, { status: 201 });
}

export async function PATCH(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get(COOKIE)?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "Owner session required" } }, { status: 401 });
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const [session] = await db.select().from(ownerSession).where(and(
    eq(ownerSession.id, sessionId),
    eq(ownerSession.mfaVerified, true),
    gt(ownerSession.expiresAt, new Date()),
  ));
  if (!session) return NextResponse.json({ error: { code: "unauthorized", message: "Owner session expired" } }, { status: 401 });

  const body = await request.json().catch(() => null) as {
    id?: string;
    action?: "suspend" | "archive" | "delete" | "reactivate";
    reason?: string;
  } | null;
  if (!body?.id?.trim() || !body.action || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Tenant id, action, and reason are required" } }, { status: 400 });
  }

  const [existing] = await db.select().from(tenant).where(eq(tenant.id, body.id.trim()));
  if (!existing) return NextResponse.json({ error: { code: "not_found", message: "Tenant not found" } }, { status: 404 });

  const now = new Date();
  const statusMap = {
    suspend: "suspended",
    archive: "archived",
    delete: "deleted",
    reactivate: "active",
  } as const;
  const nextStatus = statusMap[body.action];

  const [updated] = await db.update(tenant).set({
    status: nextStatus,
    suspendedAt: body.action === "suspend" ? now : body.action === "reactivate" ? null : existing.suspendedAt,
    deletedAt: body.action === "delete" ? now : existing.deletedAt,
    graceUntil: body.action === "archive" || body.action === "delete" ? new Date(now.getTime() + 30 * 86400_000) : existing.graceUntil,
    updatedAt: now,
  }).where(eq(tenant.id, existing.id)).returning();

  await db.insert(adminAudit).values({
    actorId: session.email,
    action: `tenant.${body.action}`,
    targetType: "tenant",
    targetId: existing.id,
    reason: body.reason.trim(),
    payload: { previousStatus: existing.status, status: nextStatus },
    traceId: crypto.randomUUID(),
  });

  return NextResponse.json({ tenant: updated });
}
