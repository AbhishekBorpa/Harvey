import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(_request: Request, context: { params: Promise<{ exportId: string }> }) {
  const { exportId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }
  try {
    const apiRes = await fetch(`${API}/exports/${exportId}/download`, {
      headers: { Cookie: `session=${sessionId}` },
      cache: "no-store",
    });
    if (!apiRes.ok) {
      const data = await apiRes.json();
      return NextResponse.json(data, { status: apiRes.status });
    }
    return new Response(apiRes.body, {
      status: apiRes.status,
      headers: {
        "Content-Type": apiRes.headers.get("content-type") ?? "application/octet-stream",
        "Content-Disposition": apiRes.headers.get("content-disposition") ?? "attachment",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Export download proxy failed", trace_id: "" } }, { status: 502 });
  }
}
