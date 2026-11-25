import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(_request: Request, context: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  try {
    const apiRes = await fetch(`${API}/matters/${matterId}/documents`, {
      headers: { Cookie: `session=${sessionId}` },
      cache: "no-store",
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Proxy failed", trace_id: "" } }, { status: 502 });
  }
}

export async function POST(request: Request, context: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  try {
    const contentType = request.headers.get("content-type") ?? "application/json";
    const body = await request.arrayBuffer();
    const apiRes = await fetch(`${API}/matters/${matterId}/documents`, {
      method: "POST",
      headers: {
        "Content-Type": contentType,
        Cookie: `session=${sessionId}`,
      },
      body,
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Proxy failed", trace_id: "" } }, { status: 502 });
  }
}
