import { describe, expect, it, vi } from "vitest";
import Fastify from "fastify";
import { citeCheckRoutes } from "../src/modules/cite-check/cite-check.routes";
import type { DbClient } from "@harvey/db";

describe("citeCheckRoutes", () => {
  it("verifies claims against provided sources and audits flagged issues", async () => {
    const insertedAudits: Array<Record<string, unknown>> = [];
    const db = {
      insert: vi.fn(() => ({
        values: vi.fn(async (vals: Record<string, unknown>) => {
          insertedAudits.push(vals);
          return [];
        }),
      })),
    } as unknown as DbClient;

    const app = Fastify();
    app.addHook("preHandler", async (req) => {
      req.session = {
        userId: "u1",
        workspaceId: "ws1",
        role: "member",
        region: "us",
      } as typeof req.session;
    });
    await app.register(citeCheckRoutes, { prefix: "/cite-check", db });

    const res = await app.inject({
      method: "POST",
      url: "/cite-check",
      payload: {
        text: "The cap is $5,000,000 [1]. The break fee is $99,000,000 [1].",
        sources: [
          {
            index: 1,
            document_id: "doc-1",
            document_name: "SPA.pdf",
            page: 4,
            text: "The seller aggregate liability cap is $5,000,000.",
          },
        ],
      },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.summary.verifiedCount).toBe(1);
    expect(body.summary.issueFoundCount).toBe(1);
    expect(body.claims[0].status).toBe("verified");
    expect(body.claims[1].status).toBe("issue_found");
    expect(insertedAudits).toHaveLength(1);
  });
});
