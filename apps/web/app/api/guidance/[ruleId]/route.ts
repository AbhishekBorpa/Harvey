import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(_request: Request, context: { params: Promise<{ ruleId: string }> }) {
  const { ruleId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }
  try {
    const apiRes = await fetch(`${API}/guidance/${ruleId}`, {
      headers: { Cookie: `session=${sessionId}` },
      cache: "no-store",
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Proxy failed", trace_id: "" } }, { status: 502 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ ruleId: string }> }) {
  const { ruleId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }
  const body = await request.json();
  try {
    const apiRes = await fetch(`${API}/guidance/${ruleId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": request.headers.get("idempotency-key") ?? crypto.randomUUID(),
        Cookie: `session=${sessionId}`,
      },
      body: JSON.stringify(body),
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Update guidance failed", trace_id: "" } }, { status: 502 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ ruleId: string }> }) {
  const { ruleId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }
  try {
    const apiRes = await fetch(`${API}/guidance/${ruleId}`, {
      method: "DELETE",
      headers: {
        "Idempotency-Key": request.headers.get("idempotency-key") ?? crypto.randomUUID(),
        Cookie: `session=${sessionId}`,
      },
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Delete guidance failed", trace_id: "" } }, { status: 502 });
  }
}
