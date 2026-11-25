import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json();
  const apiRes = await fetch(`${process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001"}/auth/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await apiRes.json();
  if (!apiRes.ok) return NextResponse.json({ error: data.error }, { status: apiRes.status });
  const response = NextResponse.json({ ok: true });
  if (data.sessionId) {
    response.cookies.set("session", data.sessionId, { httpOnly: true, path: "/", maxAge: 60 * 60 * 24 * 7 });
  }
  return response;
}
