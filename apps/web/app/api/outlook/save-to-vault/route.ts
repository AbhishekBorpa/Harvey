import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://127.0.0.1:3001";

export async function POST(request: NextRequest) {
  const body = await request.text();
  const res = await fetch(`${API_URL}/outlook/save-to-vault`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      cookie: request.headers.get("cookie") ?? "",
      ...(request.headers.get("idempotency-key")
        ? { "Idempotency-Key": request.headers.get("idempotency-key")! }
        : {}),
    },
    body,
  });
  const data = await res.text();
  return new NextResponse(data, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}
