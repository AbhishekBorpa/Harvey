import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(request: Request, context: { params: Promise<{ tableId: string }> }) {
  const { tableId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) return new Response("unauthorized", { status: 401 });

  const url = new URL(request.url);
  const upstreamUrl = new URL(`${API}/review-tables/${tableId}/stream`);
  const after = url.searchParams.get("after");
  if (after) upstreamUrl.searchParams.set("after", after);
  const lastEventId = request.headers.get("last-event-id");
  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        Cookie: `session=${sessionId}`,
        ...(lastEventId ? { "Last-Event-ID": lastEventId } : {}),
      },
      signal: request.signal,
      cache: "no-store",
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch {
    return new Response("stream unavailable", { status: 502 });
  }
}
