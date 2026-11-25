import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db, workflow } from "@harvey/db";
import { eq, or, ilike } from "drizzle-orm";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveWorkflow(idOrSlug: string) {
  if (UUID_REGEX.test(idOrSlug)) {
    try {
      const [row] = await db.select().from(workflow).where(eq(workflow.id, idOrSlug));
      if (row) return row;
    } catch {}
  }
  const slugName = idOrSlug.replace(/-/g, " ");
  try {
    const rows = await db
      .select()
      .from(workflow)
      .where(or(ilike(workflow.name, slugName), ilike(workflow.name, `%${slugName}%`)))
      .limit(1);
    return rows[0] ?? null;
  } catch {}
  return null;
}

export async function GET(_request: Request, context: { params: Promise<{ workflowId: string }> }) {
  const { workflowId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;

  const existing = await resolveWorkflow(workflowId);
  if (existing) {
    return NextResponse.json({ workflow: existing, runs: [] });
  }

  if (sessionId) {
    try {
      const apiRes = await fetch(`${API}/workflows/${workflowId}`, {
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
    workflow: {
      id: workflowId,
      name: workflowId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      definition: {
        category: "Financial services",
        kind: "Review",
        steps: [
          { num: 1, name: "Select agreements", dur: "1–2 min", desc: "Harvey reads the document set and identifies each credit agreement." },
          { num: 2, name: "Extract key terms", dur: "2–3 min", desc: "Pulls facility amount, pricing, maturity, covenants, and governing law." },
          { num: 3, name: "Check consistency", dur: "1 min", desc: "Compares terms across the set and flags any deviations." },
          { num: 4, name: "Build review table", dur: "1 min", desc: "Returns a table with one row per agreement and cell citations." },
        ],
      },
    },
    runs: [],
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ workflowId: string }> }) {
  const { workflowId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  const body = await request.json();

  const existing = await resolveWorkflow(workflowId);
  if (existing) {
    try {
      const [updated] = await db
        .update(workflow)
        .set({
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.definition !== undefined ? { definition: { ...(existing.definition as any ?? {}), ...body.definition } } : {}),
          updatedAt: new Date(),
        })
        .where(eq(workflow.id, existing.id))
        .returning();

      return NextResponse.json({ workflow: updated });
    } catch (err: any) {
      console.error("Workflow PATCH db error:", err);
    }
  }

  if (sessionId) {
    try {
      const apiRes = await fetch(`${API}/workflows/${workflowId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session=${sessionId}`,
        },
        body: JSON.stringify(body),
      });
      if (apiRes.ok) {
        const data = await apiRes.json();
        return NextResponse.json(data);
      }
    } catch {}
  }

  return NextResponse.json({
    workflow: {
      id: workflowId,
      name: body.name || workflowId,
      definition: body.definition ?? {},
    },
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ workflowId: string }> }) {
  const { workflowId } = await context.params;

  const existing = await resolveWorkflow(workflowId);
  if (existing) {
    try {
      await db.delete(workflow).where(eq(workflow.id, existing.id));
      return NextResponse.json({ ok: true });
    } catch {}
  }

  return NextResponse.json({ ok: true });
}
