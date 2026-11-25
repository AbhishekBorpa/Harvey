import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://127.0.0.1:3001";

export async function GET(request: NextRequest) {
  const qs = request.nextUrl.searchParams.toString();
  const res = await fetch(`${API_URL}/admin/analytics${qs ? `?${qs}` : ""}`, {
    headers: { cookie: request.headers.get("cookie") ?? "" },
    cache: "no-store",
  });
  const data = await res.text();
  return new NextResponse(data, {
    status: res.status,
    headers: { "Content-Type": "application/json" },
  });
}
