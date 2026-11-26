import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://127.0.0.1:3001";

export async function POST(request: NextRequest) {
  const body = await request.text();
  const idempotencyKey =
    request.headers.get("idempotency-key") ?? crypto.randomUUID();

  const res = await fetch(`${API_URL}/review-tables/suggest-columns`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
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
