import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { adminAudit, createDbClient, model, ownerSession } from "@harvey/db";

const COOKIE = "owner_session";

async function requireOwnerSession() {
  const jar = await cookies();
  const sessionId = jar.get(COOKIE)?.value;
  if (!sessionId) return { error: NextResponse.json({ error: { code: "unauthorized", message: "Owner session required" } }, { status: 401 }) };
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const [session] = await db.select().from(ownerSession).where(and(
    eq(ownerSession.id, sessionId),
    eq(ownerSession.mfaVerified, true),
    gt(ownerSession.expiresAt, new Date()),
  ));
  if (!session) return { error: NextResponse.json({ error: { code: "unauthorized", message: "Owner session expired" } }, { status: 401 }) };
  return { db, session };
}

export async function POST(request: Request) {
  const auth = await requireOwnerSession();
  if ("error" in auth) return auth.error;
  const { db, session } = auth;

  const body = await request.json().catch(() => null) as {
    id?: string;
    provider?: string;
    name?: string;
    context?: number;
    costIn?: string | number;
    costOut?: string | number;
    status?: "ga" | "preview" | "deprecated";
    latencyClass?: string;
    reason?: string;
  } | null;

  if (!body?.id?.trim() || !body.provider?.trim() || !body.name?.trim() || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Model id, provider, name, and reason are required" } }, { status: 400 });
  }

  const [existing] = await db.select().from(model).where(eq(model.id, body.id.trim()));
  if (existing) {
    return NextResponse.json({ error: { code: "conflict", message: "Model id already exists" } }, { status: 409 });
  }

  const [row] = await db.insert(model).values({
    id: body.id.trim(),
    provider: body.provider.trim(),
    name: body.name.trim(),
    context: typeof body.context === "number" && body.context > 0 ? body.context : 128000,
    costIn: String(body.costIn ?? "0.00"),
    costOut: String(body.costOut ?? "0.00"),
    status: body.status ?? "ga",
    latencyClass: body.latencyClass?.trim() || "standard",
  }).returning();

  await db.insert(adminAudit).values({
    actorId: session.email,
    action: "model.created",
    targetType: "model",
    targetId: row.id,
    reason: body.reason.trim(),
    payload: { provider: row.provider, name: row.name, status: row.status, context: row.context },
    traceId: crypto.randomUUID(),
  });

  return NextResponse.json({ model: row }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireOwnerSession();
  if ("error" in auth) return auth.error;
  const { db, session } = auth;

  const body = await request.json().catch(() => null) as {
    id?: string;
    status?: "ga" | "preview" | "deprecated" | "killed";
    enabled?: boolean;
    reason?: string;
  } | null;

  if (!body?.id?.trim() || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Model id and reason are required" } }, { status: 400 });
  }

  const [existing] = await db.select().from(model).where(eq(model.id, body.id.trim()));
  if (!existing) {
    return NextResponse.json({ error: { code: "not_found", message: "Model not found" } }, { status: 404 });
  }

  let nextStatus = existing.status;
  if (body.status) {
    nextStatus = body.status;
  } else if (body.enabled === false) {
    nextStatus = "killed";
  } else if (body.enabled === true && existing.status === "killed") {
    nextStatus = "ga";
  }

  const [updated] = await db.update(model).set({
    status: nextStatus,
    updatedAt: new Date(),
  }).where(eq(model.id, existing.id)).returning();

  await db.insert(adminAudit).values({
    actorId: session.email,
    action: nextStatus === "killed" ? "model.killed" : nextStatus === "deprecated" ? "model.deprecated" : "model.updated",
    targetType: "model",
    targetId: existing.id,
    reason: body.reason.trim(),
    payload: { previousStatus: existing.status, status: nextStatus },
    traceId: crypto.randomUUID(),
  });

  return NextResponse.json({ model: updated });
}
