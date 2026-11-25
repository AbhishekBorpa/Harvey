import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { adminAudit, createDbClient, libraryItem, ownerSession, workspace } from "@harvey/db";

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
    name?: string;
    kind?: string;
    description?: string;
    reason?: string;
  } | null;

  if (!body?.name?.trim() || !body.description?.trim() || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Name, description, and reason are required" } }, { status: 400 });
  }

  const [ws] = await db.select({ id: workspace.id }).from(workspace).limit(1);
  if (!ws) {
    return NextResponse.json({ error: { code: "not_found", message: "No workspace found" } }, { status: 404 });
  }

  const [created] = await db.insert(libraryItem).values({
    workspaceId: ws.id,
    kind: body.kind?.trim() || "workflow",
    title: body.name.trim(),
    body: body.description.trim(),
  }).returning();

  await db.insert(adminAudit).values({
    actorId: session.email,
    action: "library_item.created",
    targetType: "library_item",
    targetId: created.id,
    reason: body.reason.trim(),
    payload: { title: created.title, kind: created.kind },
    traceId: crypto.randomUUID(),
  });

  return NextResponse.json({ item: created }, { status: 201 });
}
