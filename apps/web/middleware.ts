import { NextRequest, NextResponse } from "next/server";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

type Role = "owner" | "admin" | "member" | "guest";

const OWNER_PATHS = ["/workspace-owner", "/settings"];
const ADMIN_PATHS = ["/admin"];
const MEMBER_PATHS = [
  "/assistant",
  "/vault",
  "/drafts",
  "/spaces",
  "/workflows",
  "/threads",
  "/library",
  "/guidance",
];

function matches(pathname: string, paths: string[]) {
  return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function landingFor(role: Role | string | undefined): string {
  if (role === "owner") return "/workspace-owner";
  if (role === "admin") return "/admin";
  return "/assistant";
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionId = request.cookies.get("session")?.value;

  if (!sessionId) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  let role: string | undefined;
  try {
    const res = await fetch(`${API}/auth/me`, {
      headers: { Cookie: `session=${sessionId}` },
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    const me = await res.json();
    role = me.role;
  } catch {
    // Fail closed: if the permission source is unavailable, deny access.
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname === "/profile") return NextResponse.next();

  if (matches(pathname, OWNER_PATHS) && role !== "owner") {
    return NextResponse.redirect(new URL(landingFor(role), request.url));
  }
  if (matches(pathname, ADMIN_PATHS) && role !== "admin") {
    return NextResponse.redirect(new URL(landingFor(role), request.url));
  }
  if (matches(pathname, MEMBER_PATHS) && (role === "owner" || role === "admin")) {
    return NextResponse.redirect(new URL(landingFor(role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/assistant/:path*",
    "/vault/:path*",
    "/drafts/:path*",
    "/spaces/:path*",
    "/workflows/:path*",
    "/threads/:path*",
    "/library/:path*",
    "/guidance/:path*",
    "/workspace-owner/:path*",
    "/admin/:path*",
    "/settings/:path*",
    "/profile/:path*",
  ],
};
