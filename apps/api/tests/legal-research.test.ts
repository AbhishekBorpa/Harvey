import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify from "fastify";
import {
  AdapterNotConfiguredError,
  CustomLegalAdapter,
  LexisNexisAdapter,
  WestlawAdapter,
  computeFreshness,
  verifyLegalCitations,
  type LegalResearchPassage,
} from "../src/modules/legal-research/legal-research.adapters";
import { legalResearchRoutes } from "../src/modules/legal-research/legal-research.routes";
import { queryKnowledgeConnectors } from "../src/modules/threads/knowledge-connectors";
import type { DbClient } from "@harvey/db";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

describe("Legal research adapters (fail-closed)", () => {
  it("fails closed for LexisNexis when LEXISNEXIS_API_KEY is unset", async () => {
    delete process.env["LEXISNEXIS_API_KEY"];
    const adapter = new LexisNexisAdapter();
    expect(adapter.isConfigured()).toBe(false);
    await expect(
      adapter.queryCaseLaw({
        query: "fiduciary duty",
        jurisdiction: "US-DE",
        type: "case_law",
        sourceId: "src-1",
        sourceName: "LexisNexis Delaware",
        lastUpdated: new Date(),
        limit: 5,
      }),
    ).rejects.toBeInstanceOf(AdapterNotConfiguredError);
  });

  it("fails closed for Westlaw when WESTLAW_API_KEY is unset", async () => {
    delete process.env["WESTLAW_API_KEY"];
    const adapter = new WestlawAdapter();
    expect(adapter.isConfigured()).toBe(false);
    await expect(
      adapter.queryStatutes({
        query: "DGCL 102",
        jurisdiction: "US-DE",
        type: "statute",
        sourceId: "src-2",
        sourceName: "Westlaw Statutes",
        lastUpdated: new Date(),
        limit: 5,
      }),
    ).rejects.toBeInstanceOf(AdapterNotConfiguredError);
  });

  it("fails closed for CustomLegalAdapter when baseUrl is missing", async () => {
    const adapter = new CustomLegalAdapter();
    expect(adapter.isConfigured(null)).toBe(false);
    await expect(
      adapter.queryRegulations({
        query: "Rule 10b-5",
        jurisdiction: "US-Federal",
        type: "regulation",
        sourceId: "src-3",
        sourceName: "Custom Regs",
        baseUrl: null,
        lastUpdated: new Date(),
        limit: 5,
      }),
    ).rejects.toBeInstanceOf(AdapterNotConfiguredError);
  });

  it("computes source freshness accurately", () => {
    const now = new Date("2026-11-29T00:00:00Z");
    expect(computeFreshness(null, now)).toBe("stale");
    expect(computeFreshness(new Date("2026-11-01T00:00:00Z"), now)).toBe("current");
    expect(computeFreshness(new Date("2026-01-01T00:00:00Z"), now)).toBe("stale");
  });
});

describe("verifyLegalCitations", () => {
  const passages: LegalResearchPassage[] = [
    {
      id: "p1",
      sourceId: "s1",
      provider: "lexisnexis",
      sourceName: "LexisNexis US",
      type: "case_law",
      jurisdiction: "US-DE",
      title: "Revlon, Inc. v. MacAndrews & Forbes Holdings, Inc.",
      citation: "506 A.2d 173",
      pinCite: "506 A.2d at 182",
      snippet: "The directors' role changed from defenders of the corporate bastion to auctioneers charged with getting the best price.",
      freshness: "current",
      lastUpdated: "2026-11-20T00:00:00Z",
    },
  ];

  it("verifies matching citation and quote, flags mismatched quote and missing citation", () => {
    const results = verifyLegalCitations(
      [
        {
          citation: "506 A.2d 173",
          quote: "auctioneers charged with getting the best price",
        },
        {
          citation: "506 A.2d 173",
          quote: "completely fabricated quotation",
        },
        {
          citation: "999 F.3d 1",
        },
      ],
      passages,
    );

    expect(results[0]?.status).toBe("verified");
    expect(results[1]?.status).toBe("needs_review");
    expect(results[2]?.status).toBe("issue_found");
  });
});

describe("legalResearchRoutes", () => {
  function buildMockDb(sources: Array<Record<string, unknown>>) {
    const insertedQueries: Array<Record<string, unknown>> = [];
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => {
            const chain = {
              orderBy: vi.fn(async () => sources),
              then: (resolve: (val: unknown[]) => void) => Promise.resolve(sources).then(resolve),
            };
            return chain;
          }),
        })),
      })),
      insert: vi.fn(() => ({
        values: vi.fn((vals: Record<string, unknown>) => {
          insertedQueries.push(vals);
          return {
            returning: vi.fn(async () => [{ id: "row-1", ...vals }]),
          };
        }),
      })),
    };
    return { db: db as unknown as DbClient, insertedQueries };
  }

  function buildTestApp(db: DbClient) {
    const app = Fastify();
    app.setErrorHandler((err, _req, reply) => {
      const statusCode = (err as { statusCode?: number }).statusCode ?? 500;
      reply.status(statusCode).send({ error: { message: err.message } });
    });
    app.addHook("preHandler", async (req) => {
      req.session = {
        userId: "u1",
        workspaceId: "ws1",
        role: "member",
        region: "us",
      } as typeof req.session;
    });
    return app;
  }

  it("returns 422 when no enabled sources match workspace/jurisdiction", async () => {
    const { db } = buildMockDb([]);
    const app = buildTestApp(db);
    await app.register(legalResearchRoutes, { prefix: "/legal-research", db });

    const res = await app.inject({
      method: "POST",
      url: "/legal-research/search",
      payload: { query: "fiduciary duty", jurisdiction: "US-DE" },
    });

    expect(res.statusCode).toBe(422);
  });

  it("degrades gracefully with adapter_not_configured warning when commercial key is missing", async () => {
    delete process.env["LEXISNEXIS_API_KEY"];
    const { db } = buildMockDb([
      {
        id: "src-1",
        workspaceId: "ws1",
        provider: "lexisnexis",
        name: "LexisNexis Case Law",
        type: "case_law",
        jurisdiction: "US-DE",
        coverageDescription: "Delaware Supreme Court",
        baseUrl: null,
        lastUpdated: new Date("2026-11-25T00:00:00Z"),
        enabled: true,
        deletedAt: null,
      },
    ]);
    const app = buildTestApp(db);
    await app.register(legalResearchRoutes, { prefix: "/legal-research", db });

    const res = await app.inject({
      method: "POST",
      url: "/legal-research/search",
      payload: { query: "Revlon duties", jurisdiction: "US-DE" },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.results).toEqual([]);
    expect(body.warnings).toHaveLength(1);
    expect(body.warnings[0].code).toBe("adapter_not_configured");
    expect(body.warnings[0].provider).toBe("lexisnexis");
  });

  it("queryKnowledgeConnectors fails closed for westlaw/legalresearch when unconfigured", async () => {
    delete process.env["WESTLAW_API_KEY"];
    const { db } = buildMockDb([
      {
        id: "src-w1",
        workspaceId: "ws1",
        provider: "westlaw",
        name: "Westlaw Federal",
        type: "case_law",
        jurisdiction: "US-Federal",
        baseUrl: null,
        lastUpdated: new Date(),
        enabled: true,
        deletedAt: null,
      },
    ]);

    const chunks = await queryKnowledgeConnectors({
      db,
      workspaceId: "ws1",
      activeConnectors: ["westlaw"],
      query: "fiduciary duty",
    });

    expect(chunks).toEqual([]);
  });
});
