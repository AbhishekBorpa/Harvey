import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { adminAudit, createDbClient, contentReview, ownerSession } from "@harvey/db";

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
  const body = await request.json() as { id?: string; decision?: "approved" | "rejected"; reason?: string };
  if (!body.id || !body.decision || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Item, decision, and reason are required" } }, { status: 400 });
  }
  const [existing] = await db.select().from(contentReview).where(eq(contentReview.id, body.id));
  if (!existing) return NextResponse.json({ error: { code: "not_found", message: "Review item not found" } }, { status: 404 });
  await db.update(contentReview).set({ status: body.decision, decidedAt: new Date() }).where(eq(contentReview.id, existing.id));
  await db.insert(adminAudit).values({
    actorId: owner.email,
    action: body.decision === "approved" ? "content.approved" : "content.rejected",
    targetType: "content_review",
    targetId: existing.id,
    reason: body.reason.trim(),
    payload: { name: existing.name, kind: existing.kind },
    traceId: crypto.randomUUID(),
  });
  return NextResponse.json({ ok: true });
}
