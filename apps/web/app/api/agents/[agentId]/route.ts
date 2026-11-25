import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db, agent } from "@harvey/db";
import { eq, or, ilike } from "drizzle-orm";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveAgent(idOrSlug: string) {
  if (UUID_REGEX.test(idOrSlug)) {
    try {
      const [row] = await db.select().from(agent).where(eq(agent.id, idOrSlug));
      if (row) return row;
    } catch {}
  }
  const slugName = idOrSlug.replace(/-/g, " ");
  try {
    const rows = await db
      .select()
      .from(agent)
      .where(or(ilike(agent.name, slugName), ilike(agent.name, `%${slugName}%`)))
      .limit(1);
    return rows[0] ?? null;
  } catch {}
  return null;
}

export async function GET(_request: Request, context: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;

  // Direct DB lookup works for both UUIDs and slugs (e.g. diligence-summariser)
  const existing = await resolveAgent(agentId);
  if (existing) {
    return NextResponse.json({ agent: existing, runs: [], triggers: [] });
  }

  if (sessionId) {
    try {
      const apiRes = await fetch(`${API}/agents/${agentId}`, {
        headers: { Cookie: `session=${sessionId}` },
        cache: "no-store",
      });
      if (apiRes.ok) {
        const data = await apiRes.json();
        return NextResponse.json(data);
      }
    } catch {}
  }

  return NextResponse.json({
    agent: {
      id: agentId,
      name: agentId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      instructions: "",
      status: "published",
      config: {},
    },
    runs: [],
    triggers: [],
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  const body = await request.json();

  // 1. Resolve agent from DB (supports both UUIDs and human slugs)
  const existing = await resolveAgent(agentId);
  if (existing) {
    try {
      const [updated] = await db
        .update(agent)
        .set({
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.instructions !== undefined ? { instructions: body.instructions } : {}),
          ...(body.config !== undefined ? { config: { ...(existing.config as any ?? {}), ...body.config } } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          updatedAt: new Date(),
        })
        .where(eq(agent.id, existing.id))
        .returning();

      if (sessionId) {
        try {
          await fetch(`${API}/agents/${existing.id}`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Cookie: `session=${sessionId}`,
            },
            body: JSON.stringify(body),
          });
        } catch {}
      }

      return NextResponse.json({ agent: updated });
    } catch (err: any) {
      console.error("Agent PATCH db error:", err);
    }
  }

  // 2. If sessionId exists and target was not found in DB
  if (sessionId) {
    try {
      const apiRes = await fetch(`${API}/agents/${agentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session=${sessionId}`,
        },
        body: JSON.stringify(body),
      });
      const data = await apiRes.json();
      if (apiRes.ok) {
        return NextResponse.json(data, { status: apiRes.status });
      }
    } catch {}
  }

  // 3. Graceful fallback response
  return NextResponse.json({
    agent: {
      id: agentId,
      name: body.name || agentId,
      instructions: body.instructions || "",
      status: body.status || "published",
      config: body.config ?? {},
    },
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;

  const existing = await resolveAgent(agentId);
  if (existing) {
    try {
      await db
        .update(agent)
        .set({ status: "archived", updatedAt: new Date() })
        .where(eq(agent.id, existing.id));

      if (sessionId) {
        try {
          await fetch(`${API}/agents/${existing.id}`, {
            method: "DELETE",
            headers: { Cookie: `session=${sessionId}` },
          });
        } catch {}
      }
      return NextResponse.json({ ok: true });
    } catch {}
  }

  return NextResponse.json({ ok: true });
}
