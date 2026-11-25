import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://127.0.0.1:3001";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ draftId: string }> },
) {
  const { draftId } = await context.params;
  const body = await request.text();
  const idempotencyKey =
    request.headers.get("idempotency-key") ?? crypto.randomUUID();

  const res = await fetch(`${API_URL}/drafts/${draftId}/playbook-review`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
      cookie: request.headers.get("cookie") ?? "",
    },
    body: body || "{}",
  });

  const data = await res.text();
  return new NextResponse(data, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}
