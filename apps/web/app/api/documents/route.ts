import { NextResponse } from "next/server";

// BFF route — proxies uploads to the API with idempotency key.
export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file") as File;
  const matterId = formData.get("matterId") as string;

  if (!file || !matterId) {
    return NextResponse.json(
      { error: { code: "validation_error", message: "file and matterId required", trace_id: "" } },
      { status: 400 },
    );
  }

  const idempotencyKey = crypto.randomUUID();

  const upstreamForm = new FormData();
  upstreamForm.append("file", file);
  upstreamForm.append("matterId", matterId);

  try {
    const apiRes = await fetch(
      `${process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001"}/matters/${matterId}/documents`,
      {
        method: "POST",
        headers: {
          "Idempotency-Key": idempotencyKey,
        },
        body: upstreamForm,
      },
    );

    const data = await apiRes.json();

    if (!apiRes.ok) {
      return NextResponse.json({ error: data.error }, { status: apiRes.status });
    }

    return NextResponse.json(data, { status: apiRes.status });
  } catch {
    return NextResponse.json(
      { error: { code: "internal_error", message: "Upload proxy failed", trace_id: "" } },
      { status: 502 },
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { error: { code: "method_not_allowed", message: "Use POST", trace_id: "" } },
    { status: 405 },
  );
}
