import Fastify from "fastify";
import fp from "fastify-plugin";
import { describe, expect, it } from "vitest";
import { extractTraceContext, traceMiddleware } from "../src/middleware/trace";

describe("traceMiddleware", () => {
  it("parses W3C traceparent and propagates x-trace-id", () => {
    const tp = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01";
    const ctx = extractTraceContext({ traceparent: tp });
    expect(ctx.traceId).toBe("4bf92f3577b34da6a3ce929d0e0e4736");
    expect(ctx.traceparent).toBe(tp);
  });

  it("attaches x-trace-id and traceparent headers on responses", async () => {
    const app = Fastify();
    await app.register(fp(traceMiddleware));
    app.get("/ping", async (req) => ({ traceId: req.id }));

    const res = await app.inject({ method: "GET", url: "/ping" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["x-trace-id"]).toBeTruthy();
    expect(String(res.headers["traceparent"])).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
    await app.close();
  });
});
