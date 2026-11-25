import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(_request: Request, context: { params: Promise<{ spaceId: string }> }) {
  const { spaceId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  try {
    const apiRes = await fetch(`${API}/spaces/${spaceId}`, { headers: { Cookie: `session=${sessionId}` }, cache: "no-store" });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Space proxy failed", trace_id: "" } }, { status: 502 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ spaceId: string }> }) {
  const { spaceId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  try {
    const body = await request.text();
    const apiRes = await fetch(`${API}/spaces/${spaceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: `session=${sessionId}` },
      body,
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Space update proxy failed", trace_id: "" } }, { status: 502 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ spaceId: string }> }) {
  const { spaceId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  try {
    const apiRes = await fetch(`${API}/spaces/${spaceId}`, {
      method: "DELETE",
      headers: { Cookie: `session=${sessionId}` },
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Space archive proxy failed", trace_id: "" } }, { status: 502 });
  }
}
