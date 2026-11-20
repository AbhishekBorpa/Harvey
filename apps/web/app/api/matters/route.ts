import { NextResponse } from "next/server";
import { cookies } from "next/headers";

function apiBase() {
  return process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";
}

// BFF route — list matters for the caller's session.
export async function GET() {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;

  if (!sessionId) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "No session", trace_id: "" } },
      { status: 401 },
    );
  }

  try {
    const apiRes = await fetch(`${apiBase()}/matters`, {
      headers: { Cookie: `session=${sessionId}` },
      cache: "no-store",
    });

    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json(
      { error: { code: "internal_error", message: "Matter list proxy failed", trace_id: "" } },
      { status: 502 },
    );
  }
}

// BFF route — proxy matter creation to the API with the caller's session.
export async function POST(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  const idempotencyKey = request.headers.get("idempotency-key") ?? crypto.randomUUID();
  const body = await request.json();

  if (!sessionId) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "No session", trace_id: "" } },
      { status: 401 },
    );
  }

  try {
    const apiRes = await fetch(`${apiBase()}/matters`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `session=${sessionId}`,
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: JSON.stringify(body),
    });

    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json(
      { error: { code: "internal_error", message: "Matter proxy failed", trace_id: "" } },
      { status: 502 },
    );
  }
}
