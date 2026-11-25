import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { adminAudit, createDbClient, ownerSession, routingRule } from "@harvey/db";

const COOKIE = "owner_session";

export async function PATCH(request: Request) {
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
    id?: string;
    chain?: string[];
    reason?: string;
  } | null;

  if (!body?.id?.trim() || !Array.isArray(body.chain) || body.chain.length === 0 || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Rule id, non-empty chain, and reason are required" } }, { status: 400 });
  }

  const [existing] = await db.select().from(routingRule).where(eq(routingRule.id, body.id.trim()));
  if (!existing) {
    return NextResponse.json({ error: { code: "not_found", message: "Routing rule not found" } }, { status: 404 });
  }

  const cleanChain = body.chain.map((m) => m.trim()).filter(Boolean);
  const [updated] = await db.update(routingRule).set({
    chain: cleanChain,
    updatedBy: session.email,
    updatedAt: new Date(),
  }).where(eq(routingRule.id, existing.id)).returning();

  await db.insert(adminAudit).values({
    actorId: session.email,
    action: "routing_rule.updated",
    targetType: "routing_rule",
    targetId: existing.id,
    reason: body.reason.trim(),
    payload: { task: existing.task, previousChain: existing.chain, chain: cleanChain },
    traceId: crypto.randomUUID(),
  });

  return NextResponse.json({ rule: updated });
}
