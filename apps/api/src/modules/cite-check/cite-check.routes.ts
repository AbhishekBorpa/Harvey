import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { z } from "zod";
import crypto from "node:crypto";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import { search, verifyAnswerClaims, type VerificationSource } from "@harvey/retrieval";
import { AppError, ErrorCode, logger } from "@harvey/shared";

export interface CiteCheckRoutesOptions {
  db: DbClient;
}

const citeCheckBodySchema = z.object({
  matter_id: z.string().uuid().optional(),
  text: z.string().min(10).max(20_000),
  sources: z
    .array(
      z.object({
        index: z.number().int().positive(),
        document_id: z.string(),
        document_name: z.string(),
        page: z.number().int().positive(),
        text: z.string(),
      }),
    )
    .optional(),
});

export const citeCheckRoutes: FastifyPluginAsync<CiteCheckRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // POST /cite-check — sentence-level claim, quote, and numeric verification against permitted Vault chunks
  fastify.post("/", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = citeCheckBodySchema.parse(request.body);

    let sources: VerificationSource[];
    if (body.sources && body.sources.length > 0) {
      sources = body.sources.map((s) => ({
        index: s.index,
        documentId: s.document_id,
        documentName: s.document_name,
        page: s.page,
        text: s.text,
      }));
    } else {
      const retrieved = await search({
        db,
        logger,
        user: { id: session.userId, workspaceId: session.workspaceId },
        query: body.text.slice(0, 500),
        matterId: body.matter_id,
        limit: 15,
      });
      sources = retrieved.map((r, i) => ({
        index: i + 1,
        documentId: r.documentId,
        documentName: r.documentName,
        page: r.page,
        text: r.text,
      }));
    }

    const report = verifyAnswerClaims({ answer: body.text, sources });

    if (report.summary.issueFoundCount > 0) {
      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.AI_CLAIM_VERIFICATION_FLAGGED,
          resourceType: "cite_check",
          resourceId: body.matter_id ?? undefined,
          traceId,
          payload: report.summary,
        },
      });
    }

    return {
      ...report,
      sources_checked: sources.length,
      sources: sources.map((s) => ({
        index: s.index,
        document_id: s.documentId,
        document_name: s.documentName,
        page: s.page,
      })),
    };
  });
};
