import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function POST(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  const body = await request.json();
  try {
    const apiRes = await fetch(`${API}/translation/document`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID(), Cookie: `session=${sessionId}` },
      body: JSON.stringify(body),
    });
    return NextResponse.json(await apiRes.json(), { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Document translation proxy failed", trace_id: "" } }, { status: 502 });
  }
}
