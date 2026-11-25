import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const limit = searchParams.get("limit");
  const queryParts = [];
  if (status) queryParts.push(`status=${encodeURIComponent(status)}`);
  if (limit) queryParts.push(`limit=${encodeURIComponent(limit)}`);
  const query = queryParts.length ? `?${queryParts.join("&")}` : "";

  try {
    const apiRes = await fetch(`${API}/approvals${query}`, {
      headers: { Cookie: `session=${sessionId}` },
      cache: "no-store",
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "List approvals proxy failed", trace_id: "" } }, { status: 502 });
  }
}
