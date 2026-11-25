import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }

  const url = new URL(request.url);
  const targetUrl = new URL(`${API}/tools`);
  url.searchParams.forEach((val, key) => targetUrl.searchParams.set(key, val));

  try {
    const apiRes = await fetch(targetUrl.toString(), {
      headers: { Cookie: `session=${sessionId}` },
      cache: "no-store",
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Tools proxy failed", trace_id: "" } }, { status: 502 });
  }
}
