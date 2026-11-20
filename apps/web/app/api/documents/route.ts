import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

function apiBase() { return API; }

export async function GET(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }
  const url = new URL(request.url);
  const matterId = url.searchParams.get("matterId");
  const qs = matterId ? `?matter_id=${encodeURIComponent(matterId)}` : "";
  try {
    const apiRes = await fetch(`${apiBase()}/documents${qs}`, { headers: { Cookie: `session=${sessionId}` }, cache: "no-store" });
    const data = await apiRes.json();
    if (!apiRes.ok) return NextResponse.json({ error: data.error }, { status: apiRes.status });
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Proxy failed", trace_id: "" } }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }
  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const matterId = formData.get("matterId") as string | null;
  if (!file || !matterId) {
    return NextResponse.json({ error: { code: "validation_error", message: "file and matterId required", trace_id: "" } }, { status: 400 });
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const content_base64 = buf.toString("base64");
  const idempotencyKey = crypto.randomUUID();
  try {
    const apiRes = await fetch(`${apiBase()}/documents`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
        Cookie: `session=${sessionId}`,
      },
      body: JSON.stringify({ matter_id: matterId, name: file.name, mime: file.type || "application/octet-stream", content_base64 }),
    });
    const data = await apiRes.json();
    if (!apiRes.ok) return NextResponse.json({ error: data.error }, { status: apiRes.status });
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Upload proxy failed", trace_id: "" } }, { status: 502 });
  }
}