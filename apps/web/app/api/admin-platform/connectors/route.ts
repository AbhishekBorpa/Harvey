import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { adminAudit, connector, createDbClient, ownerSession } from "@harvey/db";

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
    name?: string;
    kind?: "API" | "MCP";
    scopes?: string[];
    status?: "ga" | "preview" | "disabled";
    partnerRef?: string;
    docsUrl?: string;
    reason?: string;
  } | null;

  if (!body?.name?.trim() || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Name and reason are required" } }, { status: 400 });
  }

  const slug = (body.id?.trim() || body.name.trim())
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
  if (!slug) {
    return NextResponse.json({ error: { code: "validation_error", message: "Valid connector id is required" } }, { status: 400 });
  }

  const [existing] = await db.select().from(connector).where(eq(connector.id, slug));
  if (existing) {
    return NextResponse.json({ error: { code: "conflict", message: "Connector id already exists" } }, { status: 409 });
  }

  const status = body.status ?? "preview";
  const [row] = await db.insert(connector).values({
    id: slug,
    name: body.name.trim(),
    kind: body.kind === "MCP" ? "MCP" : "API",
    scopes: Array.isArray(body.scopes) ? body.scopes : [],
    status,
    partnerRef: body.partnerRef?.trim() || null,
    docsUrl: body.docsUrl?.trim() || null,
    globalEnabled: status !== "disabled",
  }).returning();

  await db.insert(adminAudit).values({
    actorId: session.email,
    action: "connector.created",
    targetType: "connector",
    targetId: row.id,
    reason: body.reason.trim(),
    payload: { name: row.name, kind: row.kind, status: row.status, scopes: row.scopes },
    traceId: crypto.randomUUID(),
  });

  return NextResponse.json({ connector: row }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireOwnerSession();
  if ("error" in auth) return auth.error;
  const { db, session } = auth;

  const body = await request.json().catch(() => null) as {
    id?: string;
    status?: "ga" | "preview" | "disabled";
    globalEnabled?: boolean;
    reason?: string;
  } | null;

  if (!body?.id?.trim() || !body.reason?.trim()) {
    return NextResponse.json({ error: { code: "validation_error", message: "Connector id and reason are required" } }, { status: 400 });
  }

  const [existing] = await db.select().from(connector).where(eq(connector.id, body.id.trim()));
  if (!existing) {
    return NextResponse.json({ error: { code: "not_found", message: "Connector not found" } }, { status: 404 });
  }

  const nextStatus = body.status ?? (body.globalEnabled === false ? "disabled" : existing.status);
  const nextGlobalEnabled = body.globalEnabled ?? nextStatus !== "disabled";

  const [updated] = await db.update(connector).set({
    status: nextStatus,
    globalEnabled: nextGlobalEnabled,
    updatedAt: new Date(),
  }).where(eq(connector.id, existing.id)).returning();

  await db.insert(adminAudit).values({
    actorId: session.email,
    action: nextGlobalEnabled ? "connector.updated" : "connector.disabled_globally",
    targetType: "connector",
    targetId: existing.id,
    reason: body.reason.trim(),
    payload: { status: nextStatus, globalEnabled: nextGlobalEnabled },
    traceId: crypto.randomUUID(),
  });

  return NextResponse.json({ connector: updated });
}
