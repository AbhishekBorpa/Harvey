import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://127.0.0.1:3001";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ matterId: string; factId: string }> },
) {
  const { matterId, factId } = await context.params;
  const body = await request.text();
  const res = await fetch(`${API_URL}/matters/${matterId}/facts/${factId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      cookie: request.headers.get("cookie") ?? "",
    },
    body,
  });
  const data = await res.text();
  return new NextResponse(data, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}
