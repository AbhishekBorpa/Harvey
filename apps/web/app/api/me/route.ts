import { NextResponse } from "next/server";
import { cookies } from "next/headers";

// BFF route — returns the current session / user for the shell auth guard.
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
    const apiRes = await fetch(
      `${process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001"}/auth/me`,
      {
        headers: { Cookie: `session=${sessionId}` },
      },
    );

    const data = await apiRes.json();

    if (!apiRes.ok) {
      return NextResponse.json({ error: data.error }, { status: apiRes.status });
    }

    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: { code: "internal_error", message: "Session proxy failed", trace_id: "" } },
      { status: 502 },
    );
  }
}
