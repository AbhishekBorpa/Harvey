import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://127.0.0.1:3001";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ matterId: string }> },
) {
  const { matterId } = await context.params;
  const res = await fetch(`${API_URL}/matters/${matterId}/clauses`, {
    headers: { cookie: request.headers.get("cookie") ?? "" },
    cache: "no-store",
  });
  const data = await res.text();
  return new NextResponse(data, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}
