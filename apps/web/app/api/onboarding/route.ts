import { NextResponse } from "next/server";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const apiRes = await fetch(`${API}/onboarding`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await apiRes.json();
    if (!apiRes.ok) {
      return NextResponse.json({ error: data.error }, { status: apiRes.status });
    }
    const response = NextResponse.json({ ok: true, workspaceId: data.workspaceId });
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
      { error: { code: "internal_error", message: "Onboarding proxy failed", trace_id: "" } },
      { status: 502 },
    );
  }
}
