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
