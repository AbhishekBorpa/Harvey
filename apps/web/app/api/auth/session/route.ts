import { NextResponse } from "next/server";

// BFF route — proxies session creation to the API and sets the httpOnly cookie.
// The client navigates after a 200; returning a redirect here would replay the
// POST against the destination route.
export async function POST(request: Request) {
  try {
    const body = await request.json();

    const apiRes = await fetch(
      `${process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001"}/auth/session`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );

    const data = await apiRes.json();

    if (!apiRes.ok) {
      return NextResponse.json({ error: data.error }, { status: apiRes.status });
    }

    const response = NextResponse.json({ ok: true });
    if (data.sessionId) {
      response.cookies.set("session", data.sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }
    return response;
  } catch {
    return NextResponse.json(
      { error: { code: "internal_error", message: "Session proxy failed", trace_id: "" } },
      { status: 502 },
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { error: { code: "method_not_allowed", message: "Use POST", trace_id: "" } },
    { status: 405 },
  );
}
