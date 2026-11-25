import { cookies } from "next/headers";

const API = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export async function GET(
  _request: Request,
  context: { params: Promise<{ runId: string }> },
) {
  const { runId } = await context.params;
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const apiRes = await fetch(`${API}/workflows/runs/${runId}/stream`, {
    headers: {
      Cookie: `session=${sessionId}`,
      Accept: "text/event-stream",
    },
    cache: "no-store",
  });

  return new Response(apiRes.body, {
    status: apiRes.status,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
