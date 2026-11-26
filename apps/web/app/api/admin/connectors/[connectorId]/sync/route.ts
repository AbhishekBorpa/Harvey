import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://127.0.0.1:3001";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ connectorId: string }> },
) {
  const { connectorId } = await context.params;
  const body = await request.text();
  const res = await fetch(`${API_URL}/admin/connectors/${connectorId}/sync`, {
    method: "POST",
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
