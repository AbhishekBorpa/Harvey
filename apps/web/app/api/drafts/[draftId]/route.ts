import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(request: Request, context: { params: Promise<{ draftId: string }> }) {
  const { draftId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const versionParam = searchParams.get("version");
  const query = versionParam ? `?version=${versionParam}` : "";
  try {
    const apiRes = await fetch(`${API}/drafts/${draftId}${query}`, {
      headers: { Cookie: `session=${sessionId}` },
      cache: "no-store",
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Draft fetch failed", trace_id: "" } }, { status: 502 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ draftId: string }> }) {
  const { draftId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }
  const body = await request.json();
  const ifMatch = request.headers.get("if-match") ?? "";
  try {
    const apiRes = await fetch(`${API}/drafts/${draftId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "If-Match": ifMatch,
        "Idempotency-Key": request.headers.get("idempotency-key") ?? crypto.randomUUID(),
        Cookie: `session=${sessionId}`,
      },
      body: JSON.stringify(body),
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Draft update failed", trace_id: "" } }, { status: 502 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ draftId: string }> }) {
  const { draftId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }
  try {
    const apiRes = await fetch(`${API}/drafts/${draftId}`, {
      method: "DELETE",
      headers: {
        "Idempotency-Key": request.headers.get("idempotency-key") ?? crypto.randomUUID(),
        Cookie: `session=${sessionId}`,
      },
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Draft delete failed", trace_id: "" } }, { status: 502 });
  }
}
