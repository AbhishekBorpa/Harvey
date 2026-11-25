import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db, matter, document } from "@harvey/db";
import { eq, or, ilike, sql } from "drizzle-orm";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

async function resolveMatter(matterId: string) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(matterId);
  if (isUuid) {
    const [row] = await db
      .select()
      .from(matter)
      .where(eq(matter.id, matterId));
    if (row) return row;
  }
  const normalized = matterId.replace(/-/g, " ");
  const [row] = await db
    .select()
    .from(matter)
    .where(or(ilike(matter.name, matterId), ilike(matter.name, normalized)));
  return row ?? null;
}

export async function GET(_request: Request, context: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;

  if (sessionId) {
    try {
      const apiRes = await fetch(`${API}/matters/${matterId}`, {
        headers: { Cookie: `session=${sessionId}` },
        cache: "no-store",
      });
      if (apiRes.ok) {
        const data = await apiRes.json();
        return NextResponse.json(data);
      }
    } catch {}
  }

  // Direct DB fallback
  try {
    const row = await resolveMatter(matterId);
    if (!row) {
      return NextResponse.json(
        { error: { code: "not_found", message: "Matter not found", trace_id: "" } },
        { status: 404 }
      );
    }

    const docCountResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(document)
      .where(eq(document.matterId, row.id));

    return NextResponse.json({
      id: row.id,
      name: row.name,
      client: row.client,
      number: row.number,
      status: row.status,
      workspace_id: row.workspaceId,
      lead_user_id: row.leadUserId,
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
      documentCount: docCountResult[0]?.count ?? 0,
    });
  } catch (err) {
    return NextResponse.json(
      { error: { code: "internal_error", message: "Failed to load matter", trace_id: "" } },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  const bodyText = await request.text();

  if (sessionId) {
    try {
      const apiRes = await fetch(`${API}/matters/${matterId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: `session=${sessionId}` },
        body: bodyText,
      });
      if (apiRes.ok) {
        const data = await apiRes.json();
        return NextResponse.json(data);
      }
    } catch {}
  }

  try {
    const row = await resolveMatter(matterId);
    if (!row) {
      return NextResponse.json({ error: { code: "not_found", message: "Matter not found" } }, { status: 404 });
    }
    const body = JSON.parse(bodyText);
    const [updated] = await db
      .update(matter)
      .set({
        ...(body.name ? { name: body.name } : {}),
        ...(body.client ? { client: body.client } : {}),
        ...(body.status ? { status: body.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(matter.id, row.id))
      .returning();

    return NextResponse.json({
      id: updated.id,
      name: updated.name,
      client: updated.client,
      number: updated.number,
      status: updated.status,
      updated_at: updated.updatedAt.toISOString(),
    });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Failed to update matter" } }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;

  if (sessionId) {
    try {
      const apiRes = await fetch(`${API}/matters/${matterId}`, {
        method: "DELETE",
        headers: { Cookie: `session=${sessionId}` },
      });
      if (apiRes.ok) {
        const data = await apiRes.json();
        return NextResponse.json(data);
      }
    } catch {}
  }

  try {
    const row = await resolveMatter(matterId);
    if (!row) {
      return NextResponse.json({ error: { code: "not_found", message: "Matter not found" } }, { status: 404 });
    }
    await db.update(matter).set({ deletedAt: new Date() }).where(eq(matter.id, row.id));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Failed to delete matter" } }, { status: 500 });
  }
}
