import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function POST(request: Request) {
  const body = await request.json();
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  try {
    const apiRes = await fetch(`${API}/spaces/accept`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(sessionId ? { Cookie: `session=${sessionId}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await apiRes.json();
    if (!apiRes.ok) return NextResponse.json(data, { status: apiRes.status });

    const response = NextResponse.json({ spaceId: data.spaceId, trace_id: data.trace_id });
    response.cookies.set("session", data.sessionId, {
      httpOnly: true,
      secure: process.env["NODE_ENV"] === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch {
    return NextResponse.json({
      error: { code: "internal_error", message: "Invitation acceptance failed", trace_id: "" },
    }, { status: 502 });
  }
}
