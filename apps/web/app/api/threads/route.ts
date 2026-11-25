import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const matterId = searchParams.get("matter_id");
  const query = matterId ? `?matter_id=${matterId}` : "";
  try {
    const apiRes = await fetch(`${API}/threads${query}`, { headers: { Cookie: `session=${sessionId}` }, cache: "no-store" });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Proxy failed", trace_id: "" } }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  const body = await request.json();
  const idempotencyKey = request.headers.get("idempotency-key") ?? crypto.randomUUID();
  try {
    const apiRes = await fetch(`${API}/threads`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: `session=${sessionId}`, ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
      body: JSON.stringify(body),
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Proxy failed", trace_id: "" } }, { status: 502 });
  }
}