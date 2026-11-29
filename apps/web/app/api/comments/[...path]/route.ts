import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

async function proxy(request: NextRequest, path: string[]) {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "No session", trace_id: "" } },
      { status: 401 },
    );
  }
  const suffix = path.length ? `/${path.join("/")}` : "";
  const target = `${API}/comments${suffix}${request.nextUrl.search}`;
  const init: RequestInit = {
    method: request.method,
    headers: { Cookie: `session=${sessionId}`, "Content-Type": "application/json" },
    cache: "no-store",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.text();
  }
  try {
    const apiRes = await fetch(target, init);
    return NextResponse.json(await apiRes.json(), { status: apiRes.status });
  } catch {
    return NextResponse.json(
      { error: { code: "internal_error", message: "Comments proxy failed", trace_id: "" } },
      { status: 502 },
    );
  }
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}
