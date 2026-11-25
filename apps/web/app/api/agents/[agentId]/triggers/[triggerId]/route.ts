import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ agentId: string; triggerId: string }> },
) {
  const { agentId, triggerId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });

  try {
    const body = await request.json();
    const apiRes = await fetch(`${API}/agents/${agentId}/triggers/${triggerId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: `session=${sessionId}`,
      },
      body: JSON.stringify(body),
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Trigger update failed", trace_id: "" } }, { status: 502 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ agentId: string; triggerId: string }> },
) {
  const { agentId, triggerId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });

  try {
    const apiRes = await fetch(`${API}/agents/${agentId}/triggers/${triggerId}`, {
      method: "DELETE",
      headers: { Cookie: `session=${sessionId}` },
    });
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Trigger delete failed", trace_id: "" } }, { status: 502 });
  }
}
