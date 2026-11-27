import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  try {
    const apiRes = await fetch(`${API}/retention/policies/${id}`, { method: "DELETE", headers: { Cookie: `session=${sessionId}` } });
    return NextResponse.json(await apiRes.json(), { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Policy delete proxy failed", trace_id: "" } }, { status: 502 });
  }
}
