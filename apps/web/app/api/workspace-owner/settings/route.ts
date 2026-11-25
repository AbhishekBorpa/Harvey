import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

async function proxy(method: "GET" | "PATCH", request?: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  try {
    const apiRes = await fetch(`${API}/workspace-owner/settings`, {
      method,
      headers: { Cookie: `session=${sessionId}`, "Content-Type": "application/json" },
      body: method === "PATCH" && request ? await request.text() : undefined,
      cache: "no-store",
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Proxy failed", trace_id: "" } }, { status: 502 });
  }
}

export const GET = () => proxy("GET");
export const PATCH = (request: Request) => proxy("PATCH", request);
