import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function POST(_request: Request, context: { params: Promise<{ spaceId: string; memberId: string }> }) {
  const { spaceId, memberId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }
  try {
    const apiRes = await fetch(`${API}/spaces/${spaceId}/members/${memberId}/revoke`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID(), Cookie: `session=${sessionId}` },
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Member revocation failed", trace_id: "" } }, { status: 502 });
  }
}
