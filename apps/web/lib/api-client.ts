export function createClient(baseUrl = "") {
  async function request(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...((init?.headers as Record<string, string>) ?? {}),
    };

    // Add idempotency key for POST requests that create resources
    if (init?.method === "POST" && !headers["idempotency-key"]) {
      headers["idempotency-key"] = crypto.randomUUID();
    }

    const res = await fetch(`${baseUrl}${input}`, {
      ...init,
      headers,
      credentials: "include",
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({}));
      throw new Error(error.error?.message || `Request failed: ${res.status}`);
    }

    return res;
  }

  return {
    get: (input: RequestInfo | URL, init?: RequestInit) =>
      request(input, { ...init, method: "GET" }),
    post: (input: RequestInfo | URL, body?: unknown, init?: RequestInit) =>
      request(input, {
        ...init,
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      }),
    patch: (input: RequestInfo | URL, body?: unknown, init?: RequestInit) =>
      request(input, {
        ...init,
        method: "PATCH",
        body: body ? JSON.stringify(body) : undefined,
      }),
    delete: (input: RequestInfo | URL, init?: RequestInit) =>
      request(input, { ...init, method: "DELETE" }),
  };
}

export type ApiClient = ReturnType<typeof createClient>;

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly traceId?: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { idempotencyKey?: string } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body && typeof init.body === "string") {
    headers.set("Content-Type", "application/json");
  }
  if (init.idempotencyKey) {
    headers.set("Idempotency-Key", init.idempotencyKey);
  }

  const res = await fetch(path, {
    ...init,
    credentials: init.credentials ?? "include",
    cache: init.cache ?? "no-store",
    headers,
  });

  const data = (await res.json()) as T & {
    error?: { code?: string; message?: string; trace_id?: string };
  };
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      data.error?.message ?? `Request failed (${res.status})`,
      data.error?.code,
      data.error?.trace_id,
    );
  }
  return data;
}

export const apiClient = {
  get: <T>(path: string) => apiFetch<T>(path, { method: "GET" }),
  post: <T>(path: string, body: unknown, idempotencyKey = crypto.randomUUID()) =>
    apiFetch<T>(path, { method: "POST", body: JSON.stringify(body), idempotencyKey }),
  patch: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: "PUT", body: JSON.stringify(body) }),
  delete: <T>(path: string) => apiFetch<T>(path, { method: "DELETE" }),
};
