import { NextResponse } from "next/server";

async function proxy(request: Request, path: string[]) {
  const url = `${process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001"}/admin/${path.join("/")}${new URL(request.url).search}`;
  const apiRes = await fetch(url, {
    method: request.method,
    headers: { "Content-Type": "application/json", cookie: request.headers.get("cookie") ?? "" },
    body: request.method !== "GET" ? await request.text() : undefined,
  });
  const data = await apiRes.json().catch(() => ({}));
  return NextResponse.json(data, { status: apiRes.status });
}

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxy(request, path);
}
export async function POST(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxy(request, path);
}
export async function PATCH(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxy(request, path);
}
