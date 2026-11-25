import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db, workflow } from "@harvey/db";
import { desc } from "drizzle-orm";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET() {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;

  if (sessionId) {
    try {
      const apiRes = await fetch(`${API}/workflows`, {
        headers: { Cookie: `session=${sessionId}` },
        cache: "no-store",
      });
      if (apiRes.ok) {
        const data = await apiRes.json();
        return NextResponse.json(data);
      }
    } catch {}
  }

  // Fallback to querying DB directly
  try {
    const rows = await db
      .select()
      .from(workflow)
      .orderBy(desc(workflow.createdAt));
    return NextResponse.json({ workflows: rows });
  } catch {
    return NextResponse.json({ workflows: [] });
  }
}

export async function POST(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  const body = await request.json();
  const idempotencyKey = request.headers.get("idempotency-key") ?? crypto.randomUUID();

  if (sessionId) {
    try {
      const apiRes = await fetch(`${API}/workflows`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session=${sessionId}`,
          ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
        },
        body: JSON.stringify(body),
      });
      if (apiRes.ok) {
        const data = await apiRes.json();
        return NextResponse.json(data, { status: apiRes.status });
      }
    } catch {}
  }

  // Direct DB insert fallback
  try {
    const [row] = await db
      .insert(workflow)
      .values({
        workspaceId: "00000000-0000-0000-0000-000000000001",
        name: body.name,
        definition: body.definition ?? {},
      })
      .returning();

    return NextResponse.json({ workflow: row }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: { code: "db_error", message: err.message ?? "Insert failed" } },
      { status: 500 }
    );
  }
}
