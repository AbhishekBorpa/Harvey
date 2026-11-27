import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

function sessionIdFrom(jar: Awaited<ReturnType<typeof cookies>>): string | undefined {
  return jar.get("session")?.value;
}

export async function GET() {
  const jar = await cookies();
  const sessionId = sessionIdFrom(jar);
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  try {
    const apiRes = await fetch(`${API}/retention/policies`, { headers: { Cookie: `session=${sessionId}` }, cache: "no-store" });
    return NextResponse.json(await apiRes.json(), { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Policies proxy failed", trace_id: "" } }, { status: 502 });
  }
}

export async function PUT(request: Request) {
  const jar = await cookies();
  const sessionId = sessionIdFrom(jar);
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  const body = await request.json();
  try {
    const apiRes = await fetch(`${API}/retention/policies`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID(), Cookie: `session=${sessionId}` },
      body: JSON.stringify(body),
    });
    return NextResponse.json(await apiRes.json(), { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Policy save proxy failed", trace_id: "" } }, { status: 502 });
  }
}
