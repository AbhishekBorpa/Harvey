import { cookies } from "next/headers";
const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";
export async function GET(_request: Request, context: { params: Promise<{ threadId: string }> }) {
  const { threadId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return new Response("unauthorized", { status: 401 });
  const upstream = await fetch(`${API}/threads/${threadId}/stream`, {
    headers: { Cookie: `session=${sessionId}` },
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
  });
}
