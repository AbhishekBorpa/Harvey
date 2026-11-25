import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const { groupId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }

  try {
    const body = await request.json();
    const apiRes = await fetch(`${API}/admin/groups/${groupId}`, {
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
    return NextResponse.json({ error: { code: "internal_error", message: "Group update proxy failed", trace_id: "" } }, { status: 502 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const { groupId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json({ error: { code: "unauthorized", message: "No session", trace_id: "" } }, { status: 401 });
  }

  try {
    const apiRes = await fetch(`${API}/admin/groups/${groupId}`, {
      method: "DELETE",
      headers: { Cookie: `session=${sessionId}` },
    });
    if (apiRes.status === 204) {
      return new Response(null, { status: 204 });
    }
    const data = await apiRes.json();
    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json({ error: { code: "internal_error", message: "Group delete proxy failed", trace_id: "" } }, { status: 502 });
  }
}
