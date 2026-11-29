import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, desc, eq, isNull } from "drizzle-orm";
import crypto from "node:crypto";
import { legalSource, researchQuery } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { completeWithFallback } from "@harvey/models";
import { checkWorkspaceSpendCap, SpendCapExceededError } from "@harvey/runner";
import { AppError, ErrorCode, logger } from "@harvey/shared";
import {
  computeFreshness,
  getLegalAdapter,
  verifyLegalCitations,
  type LegalResearchPassage,
} from "./legal-research.adapters";
import { searchWorkspaceLegalSources, type SourceWarning } from "./legal-research.service";
import {
  citeCheckSchema,
  createLegalSourceSchema,
  memorandumSchema,
  searchLegalResearchSchema,
  updateLegalSourceSchema,
} from "./legal-research.schemas";

export interface LegalResearchRoutesOptions {
  db: DbClient;
}

export const legalResearchRoutes: FastifyPluginAsync<LegalResearchRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  function requireAdminOrOwner(request: FastifyRequest) {
    const session = requireSession(request);
    if (session.role !== "owner" && session.role !== "admin") {
      throw new AppError(ErrorCode.FORBIDDEN, "Admin or owner role required", 403, request.id);
    }
    return session;
  }

  // GET /legal-research/sources
  fastify.get("/sources", async (request) => {
    const session = requireSession(request);
    const rows = await db
      .select()
      .from(legalSource)
      .where(and(eq(legalSource.workspaceId, session.workspaceId), isNull(legalSource.deletedAt)))
      .orderBy(desc(legalSource.enabled), legalSource.name);

    return {
      sources: rows.map((row) => {
        const adapter = getLegalAdapter(row.provider);
        return {
          id: row.id,
          provider: row.provider,
          name: row.name,
          type: row.type,
          jurisdiction: row.jurisdiction,
          coverage_description: row.coverageDescription,
          enabled: row.enabled,
          configured: adapter.isConfigured(row.baseUrl),
          freshness: computeFreshness(row.lastUpdated),
          last_updated: row.lastUpdated ? row.lastUpdated.toISOString() : null,
        };
      }),
    };
  });

  // POST /legal-research/sources (admin/owner)
  fastify.post("/sources", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireAdminOrOwner(request);
    const body = createLegalSourceSchema.parse(request.body);

    const [created] = await db
      .insert(legalSource)
      .values({
        workspaceId: session.workspaceId,
        provider: body.provider,
        name: body.name,
        type: body.type,
        jurisdiction: body.jurisdiction,
        coverageDescription: body.coverage_description ?? null,
        baseUrl: body.base_url ?? null,
        enabled: body.enabled ?? false,
      })
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.LEGAL_SOURCE_UPDATED,
        resourceType: "legal_source",
        resourceId: created.id,
        traceId,
        payload: { provider: created.provider, jurisdiction: created.jurisdiction, enabled: created.enabled },
      },
    });

    return reply.status(201).send({
      source: {
        id: created.id,
        provider: created.provider,
        name: created.name,
        type: created.type,
        jurisdiction: created.jurisdiction,
        coverage_description: created.coverageDescription,
        enabled: created.enabled,
        configured: getLegalAdapter(created.provider).isConfigured(created.baseUrl),
        freshness: computeFreshness(created.lastUpdated),
        last_updated: created.lastUpdated ? created.lastUpdated.toISOString() : null,
      },
    });
  });

  // PATCH /legal-research/sources/:id (admin/owner)
  fastify.patch<{ Params: { id: string } }>("/sources/:id", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireAdminOrOwner(request);
    const body = updateLegalSourceSchema.parse(request.body);

    const [existing] = await db
      .select()
      .from(legalSource)
      .where(
        and(
          eq(legalSource.id, request.params.id),
          eq(legalSource.workspaceId, session.workspaceId),
          isNull(legalSource.deletedAt),
        ),
      );
    if (!existing) {
      throw new AppError(ErrorCode.NOT_FOUND, "Legal source not found", 404, traceId);
    }

    const [updated] = await db
      .update(legalSource)
      .set({
        ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
        ...(body.coverage_description !== undefined ? { coverageDescription: body.coverage_description } : {}),
        ...(body.base_url !== undefined ? { baseUrl: body.base_url } : {}),
        ...(body.last_updated !== undefined ? { lastUpdated: new Date(body.last_updated) } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(legalSource.id, existing.id), eq(legalSource.workspaceId, session.workspaceId)))
      .returning();

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.LEGAL_SOURCE_UPDATED,
        resourceType: "legal_source",
        resourceId: updated.id,
        traceId,
        payload: { enabled: updated.enabled },
      },
    });

    return {
      source: {
        id: updated.id,
        provider: updated.provider,
        name: updated.name,
        type: updated.type,
        jurisdiction: updated.jurisdiction,
        coverage_description: updated.coverageDescription,
        enabled: updated.enabled,
        configured: getLegalAdapter(updated.provider).isConfigured(updated.baseUrl),
        freshness: computeFreshness(updated.lastUpdated),
        last_updated: updated.lastUpdated ? updated.lastUpdated.toISOString() : null,
      },
    };
  });

  // GET /legal-research/jurisdictions
  fastify.get("/jurisdictions", async (request) => {
    const session = requireSession(request);
    const rows = await db
      .select({ jurisdiction: legalSource.jurisdiction, enabled: legalSource.enabled })
      .from(legalSource)
      .where(and(eq(legalSource.workspaceId, session.workspaceId), isNull(legalSource.deletedAt)));

    const enabledSet = new Set(rows.filter((r) => r.enabled).map((r) => r.jurisdiction));
    const allSet = new Set(rows.map((r) => r.jurisdiction));

    return {
      jurisdictions: [...allSet].sort().map((j) => ({
        code: j,
        enabled: enabledSet.has(j),
      })),
    };
  });

  // POST /legal-research/search
  fastify.post("/search", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = searchLegalResearchSchema.parse(request.body);
    const limit = body.limit ?? 15;

    const { passages, warnings, sourcesChecked } = await searchWorkspaceLegalSources({
      db,
      workspaceId: session.workspaceId,
      query: body.query,
      jurisdiction: body.jurisdiction,
      sourceTypes: body.source_types,
      limit,
    });

    if (sourcesChecked === 0) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        "No enabled legal research sources match your workspace or jurisdiction filters",
        422,
        traceId,
      );
    }

    await db.insert(researchQuery).values({
      workspaceId: session.workspaceId,
      userId: session.userId,
      query: body.query,
      jurisdiction: body.jurisdiction ?? null,
      sourceTypes: body.source_types ?? [],
      resultsCount: passages.length,
    });

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.LEGAL_RESEARCH_SEARCHED,
        resourceType: "legal_research",
        traceId,
        payload: {
          query: body.query.slice(0, 200),
          jurisdiction: body.jurisdiction ?? null,
          sources_checked: sourcesChecked,
          results_count: passages.length,
          warnings_count: warnings.length,
        },
      },
    });

    return { results: passages, warnings, sources_checked: sourcesChecked };
  });

  // POST /legal-research/cite-check
  fastify.post("/cite-check", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = citeCheckSchema.parse(request.body);

    let passages: LegalResearchPassage[] = body.passages ?? [];
    const warnings: SourceWarning[] = [];

    if (passages.length === 0) {
      for (const claim of body.claims) {
        const res = await searchWorkspaceLegalSources({
          db,
          workspaceId: session.workspaceId,
          query: claim.citation,
          jurisdiction: body.jurisdiction,
          limit: 5,
        });
        passages.push(...res.passages);
        warnings.push(...res.warnings);
      }
    }

    const checks = verifyLegalCitations(body.claims, passages);

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.LEGAL_RESEARCH_CITE_CHECKED,
        resourceType: "legal_research",
        traceId,
        payload: {
          claims_count: body.claims.length,
          verified_count: checks.filter((c) => c.status === "verified").length,
          issues_count: checks.filter((c) => c.status !== "verified").length,
        },
      },
    });

    return { checks, warnings };
  });

  // POST /legal-research/memorandum
  fastify.post("/memorandum", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = memorandumSchema.parse(request.body);

    const { passages, warnings, sourcesChecked } = await searchWorkspaceLegalSources({
      db,
      workspaceId: session.workspaceId,
      query: body.query,
      jurisdiction: body.jurisdiction,
      sourceTypes: body.source_types,
      limit: 12,
    });

    if (sourcesChecked === 0) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        "No enabled legal research sources match your workspace or jurisdiction filters",
        422,
        traceId,
      );
    }

    if (passages.length === 0) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        "No authorities retrieved from configured legal sources; cannot generate a grounded memorandum",
        422,
        traceId,
      );
    }

    const context = passages
      .map(
        (p, i) =>
          `[${i + 1}] ${p.title} — ${p.citation}${p.pinCite ? ` (${p.pinCite})` : ""} [${p.jurisdiction}, ${p.type}, freshness=${p.freshness}]\n${p.snippet}`,
      )
      .join("\n\n");

    try {
      await checkWorkspaceSpendCap({
        db,
        workspaceId: session.workspaceId,
        actorId: session.userId,
        traceId,
      });
    } catch (err) {
      if (err instanceof SpendCapExceededError) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, err.message, 429, traceId);
      }
      throw err;
    }

    const completion = await completeWithFallback({
      task: "legal_research",
      messages: [
        {
          role: "system",
          content:
            "You are a legal research assistant. Draft a structured legal research memorandum (Issue, Short Answer, Analysis, Conclusion) grounded strictly in the provided authorities. Every legal proposition must carry an inline citation matching the exact citation string from the sources.",
        },
        {
          role: "user",
          content: `Research question: ${body.query}\nJurisdiction: ${body.jurisdiction ?? "All enabled"}\n\nAuthorities:\n${context}`,
        },
      ],
    });

    const citeCheck = verifyLegalCitations(
      passages.map((p) => ({ citation: p.citation })),
      passages,
    );

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: AuditAction.LEGAL_RESEARCH_MEMORANDUM_GENERATED,
        resourceType: "legal_research",
        traceId,
        payload: {
          query: body.query.slice(0, 200),
          jurisdiction: body.jurisdiction ?? null,
          authorities_count: passages.length,
          model: completion.model,
        },
      },
    });

    return {
      title: body.title ?? `Research Memorandum: ${body.query.slice(0, 80)}`,
      memorandum: completion.text,
      authorities: passages,
      cite_check: citeCheck,
      warnings,
      model: completion.model,
    };
  });
};
