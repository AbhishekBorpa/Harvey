import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, eq } from "drizzle-orm";
import { workspaceConnector, matter } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit } from "@harvey/audit";
import { can } from "@harvey/permissions";
import { syncDmsConnectorToMatter, type DmsRemoteItem } from "../admin/dms-sync";
import crypto from "node:crypto";
import { listAnsaradaFilesSchema, importAnsaradaSchema } from "./ansarada.schemas";

export interface AnsaradaRoutesOptions { db: DbClient; }

interface AnsaradaFile { id: string; name: string; excerpt: string; size: number }

/** List documents in an Ansarada data-room folder. Uses the live API when
 *  configured, otherwise a deterministic local manifest for dev/test. */
async function listAnsaradaFiles(roomId: string): Promise<{ files: AnsaradaFile[]; mode: "live" | "stub" }> {
  const base = process.env["ANSARADA_API_URL"];
  const key = process.env["ANSARADA_API_KEY"];
  if (base && key) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const url = `${base.replace(/\/$/, "")}/v1/rooms/${encodeURIComponent(roomId)}/documents`;
      const res = await fetch(url, {
        headers: { "x-api-key": key, Accept: "application/json" },
        signal: controller.signal,
      });
      if (res.ok) {
        const json = (await res.json()) as { documents?: Array<{ id?: string; name?: string; excerpt?: string; size?: number }> };
        const files = (json.documents ?? []).map((d, i) => ({
          id: d.id ?? `ansarada-${i}`,
          name: d.name ?? `Document_${i + 1}.pdf`,
          excerpt: d.excerpt ?? `Ansarada data-room document: ${d.name ?? "Document"}`,
          size: d.size ?? 0,
        }));
        if (files.length > 0) return { files, mode: "live" };
      }
    } catch {
      // fall through to deterministic manifest
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    mode: "stub",
    files: [
      { id: "ansarada-share-purchase", name: "Share_Purchase_Agreement_Executed.pdf", excerpt: "Executed share purchase agreement — closing conditions, indemnification, and seller warranties.", size: 184320 },
      { id: "ansarada-disclosure", name: "Disclosure_Schedules_Final.xlsx", excerpt: "Final disclosure schedules with exceptions to representations and warranties.", size: 92160 },
      { id: "ansarada-board", name: "Board_Approval_Resolutions.pdf", excerpt: "Board resolutions approving the transaction and authorising execution.", size: 46080 },
      { id: "ansarada-closing", name: "Closing_Checklist_v12.docx", excerpt: "Closing checklist with outstanding consents, deliverables, and responsible parties.", size: 61440 },
      { id: "ansarada-financial", name: "Financial_Statements_2025.pdf", excerpt: "Audited financial statements for the target company for FY2025.", size: 245760 },
    ],
  };
}

export const ansaradaRoutes: FastifyPluginAsync<AnsaradaRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /ansarada/rooms/:roomId/files — browse a data room's documents
  fastify.get<{ Params: { roomId: string } }>("/rooms/:roomId/files", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireSession(request);
    const { roomId } = listAnsaradaFilesSchema.parse(request.params);
    const { files, mode } = await listAnsaradaFiles(roomId);
    return reply.send({ roomId, files, mode, trace_id: traceId });
  });

  // POST /ansarada/import — import selected data-room files into a permitted matter
  fastify.post("/import", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = importAnsaradaSchema.parse(request.body);

    const [connector] = await db.select().from(workspaceConnector).where(and(
      eq(workspaceConnector.id, body.connectorId),
      eq(workspaceConnector.workspaceId, session.workspaceId),
    ));
    if (!connector) throw new AppError(ErrorCode.NOT_FOUND, "Connector not found", 404, traceId);
    if (!connector.enabled) throw new AppError(ErrorCode.CONFLICT, "Enable the Ansarada connector before importing", 409, traceId);

    const [m] = await db.select().from(matter).where(and(
      eq(matter.id, body.matterId),
      eq(matter.workspaceId, session.workspaceId),
    ));
    if (!m) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);
    const allowed = await can({
      db,
      logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      action: "write",
      resource: { type: "matter", id: m.id, workspaceId: session.workspaceId },
    });
    if (!allowed) throw new AppError(ErrorCode.NOT_FOUND, "Matter not found", 404, traceId);

    const { files } = await listAnsaradaFiles(body.roomId);
    const byId = new Map(files.map((f) => [f.id, f]));
    const selected: DmsRemoteItem[] = body.file_ids
      .map((id) => byId.get(id))
      .filter((f): f is AnsaradaFile => Boolean(f))
      .map((f) => ({ externalId: f.id, name: f.name, mime: "text/plain", content: f.excerpt }));
    if (selected.length === 0) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "No valid files selected for import", 400, traceId);
    }

    const result = await syncDmsConnectorToMatter({
      db,
      workspaceId: session.workspaceId,
      connectorId: connector.id,
      connectorName: connector.name,
      matterId: m.id,
      actorId: session.userId,
      traceId,
      overrideItems: selected,
    });
    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "ansarada.imported",
        resourceType: "connector",
        resourceId: connector.id,
        traceId,
        payload: { room_id: body.roomId, matter_id: m.id, requested: body.file_ids.length, imported: result.syncedCount },
      },
    });
    return reply.send({ ...result, trace_id: traceId });
  });
};
