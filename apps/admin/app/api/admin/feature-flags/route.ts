import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { adminAudit, createDbClient, featureFlag, ownerSession } from "@harvey/db";

async function requireOwner() {
  const jar = await cookies();
  const id = jar.get("owner_session")?.value;
  if (!id) return null;
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const [owner] = await db.select().from(ownerSession).where(and(
    eq(ownerSession.id, id),
    eq(ownerSession.mfaVerified, true),
    gt(ownerSession.expiresAt, new Date()),
  ));
  return owner ? { db, owner } : null;
}

export async function POST(request: Request) {
  const auth = await requireOwner();
  if (!auth) return NextResponse.json({ error: { code: "unauthorized", message: "Owner session required" } }, { status: 401 });
  const body = await request.json() as {
    id?: string;
    key?: string;
    scope?: "global" | "plan" | "tenant";
    scopeRef?: string;
    enabled?: boolean;
    rollout?: number;
    owner?: string;
    expiresAt?: string;
    reason?: string;
  };
  const [existing] = body.id
    ? await auth.db.select().from(featureFlag).where(eq(featureFlag.id, body.id))
    : [null];
  if (body.id && existing) {
    await auth.db.update(featureFlag).set({
      enabled: body.enabled ?? existing.enabled,
      rollout: body.rollout ?? existing.rollout,
      updatedAt: new Date(),
    }).where(eq(featureFlag.id, existing.id));
  } else {
    if (!body.key?.trim() || !body.scopeRef?.trim() || !body.reason?.trim()) {
      return NextResponse.json({ error: { code: "validation_error", message: "Key, scope reference, and reason are required" } }, { status: 400 });
    }
    await auth.db.insert(featureFlag).values({
      key: body.key.trim(),
      scope: body.scope ?? "global",
      scopeRef: body.scopeRef.trim(),
      enabled: false,
      rollout: Math.min(100, Math.max(0, body.rollout ?? 0)),
      owner: body.owner ?? auth.owner.email,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
    });
  }
  await auth.db.insert(adminAudit).values({
    actorId: auth.owner.email,
    action: body.id ? "feature_flag.toggled" : "feature_flag.created",
    targetType: "feature_flag",
    targetId: body.id ?? body.key ?? null,
    reason: body.reason ?? "Owner action",
    payload: body,
    traceId: crypto.randomUUID(),
  });
  return NextResponse.json({ ok: true });
}
