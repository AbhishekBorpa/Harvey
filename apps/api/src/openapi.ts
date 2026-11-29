export interface OpenApiRouteEntry {
  method: string;
  url: string;
}

export function buildOpenApiSpec(routes: OpenApiRouteEntry[]) {
  const paths: Record<string, Record<string, unknown>> = {};

  for (const r of routes) {
    const cleanPath = r.url.replace(/:([a-zA-Z0-9_]+)/g, "{$1}");
    const method = r.method.toLowerCase();
    if (!["get", "post", "put", "patch", "delete"].includes(method)) continue;
    paths[cleanPath] ??= {};
    paths[cleanPath]![method] = {
      summary: `${r.method.toUpperCase()} ${cleanPath}`,
      responses: {
        "200": { description: "Success" },
        "401": { description: "Unauthorized" },
        "403": { description: "Forbidden" },
      },
    };
  }

  return {
    openapi: "3.1.0",
    info: {
      title: "Harvey Legal AI API",
      version: "1.0.0",
      description: "Permission-scoped legal AI workspace API.",
    },
    components: {
      securitySchemes: {
        cookieAuth: { type: "apiKey", in: "cookie", name: "session" },
        bearerAuth: { type: "http", scheme: "bearer" },
      },
    },
    security: [{ cookieAuth: [] }, { bearerAuth: [] }],
    paths,
  };
}
