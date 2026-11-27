import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(request: Request) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const params = new URLSearchParams();
  if (searchParams.get("matter_id")) params.set("matter_id", searchParams.get("matter_id")!);
  if (searchParams.get("client_matter_id")) params.set("client_matter_id", searchParams.get("client_matter_id")!);
  try {
    const apiRes = await fetch(`${API}/retention/effective?${params.toString()}`, { headers: { Cookie: `session=${sessionId}` }, cache: "no-store" });
    return NextResponse.json(await apiRes.json(), { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Effective policy proxy failed", trace_id: "" } }, { status: 502 });
  }
}
