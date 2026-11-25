import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function POST(
  request: Request,
  context: { params: Promise<{ approvalId: string }> },
) {
  const { approvalId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }

  try {
    const apiRes = await fetch(`${API}/approvals/${approvalId}/approve`, {
      method: "POST",
      headers: {
        "Idempotency-Key": request.headers.get("Idempotency-Key") ?? crypto.randomUUID(),
        Cookie: `session=${sessionId}`,
      },
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Approve proxy failed", trace_id: "" } }, { status: 502 });
  }
}
