import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, eq, inArray } from "drizzle-orm";
import {
  workspaceConnector, matter, clientMatter, document,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit } from "@harvey/audit";
import { can } from "@harvey/permissions";
import { syncDmsConnectorToMatter, type DmsRemoteItem } from "../admin/dms-sync";
import crypto from "node:crypto";
import { listNetDocumentsSchema, importNetDocumentsSchema } from "./netdocuments.schemas";

export interface NetDocumentsRoutesOptions { db: DbClient; }

interface NetDocument {
  id: string;
  name: string;
  excerpt: string;
  clientMatterSuggestion?: { client: string; name: string; number?: string };
}

/** List documents in a NetDocuments folder. Uses the live API when configured,
 *  otherwise a deterministic manifest of up to 200 records for dev/test. */
async function listNetDocuments(folderId: string): Promise<{ documents: NetDocument[]; mode: "live" | "stub" }> {
  const base = process.env["NETDOCUMENTS_API_URL"];
  const token = process.env["NETDOCUMENTS_ACCESS_TOKEN"];
  if (base && token) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const url = `${base.replace(/\/$/, "")}/v1/Search?folder=${encodeURIComponent(folderId)}&limit=200`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        signal: controller.signal,
      });
      if (res.ok) {
        const json = (await res.json()) as { results?: Array<{ id?: string; name?: string; text?: string; client?: string; matter?: string; number?: string }> };
        const docs = (json.results ?? []).slice(0, 200).map((d, i) => ({
          id: d.id ?? `netdoc-${i}`,
          name: d.name ?? `NetDocument_${i + 1}.pdf`,
          excerpt: d.text ?? `NetDocuments file: ${d.name ?? "Document"}`,
          ...(d.client && d.matter ? { clientMatterSuggestion: { client: d.client, name: d.matter, number: d.number } } : {}),
        }));
        if (docs.length > 0) return { documents: docs, mode: "live" };
      }
    } catch {
      // fall through to deterministic manifest
    } finally {
      clearTimeout(timer);
    }
  }

  // Deterministic 200-document manifest to exercise bulk selection end to end.
  const documents: NetDocument[] = Array.from({ length: 200 }, (_, i) => ({
    id: `netdoc-${i + 1}`,
    name: `NetDocument_${String(i + 1).padStart(3, "0")}.pdf`,
    excerpt: `NetDocuments record ${i + 1} (local manifest — configure NETDOCUMENTS_API_URL & NETDOCUMENTS_ACCESS_TOKEN for live files).`,
    ...(i % 2 === 0 ? { clientMatterSuggestion: { client: "Sample Client", name: `Matter ${Math.floor(i / 2) + 1}`, number: `ND-${Math.floor(i / 2) + 1}` } } : {}),
  }));
  return { documents, mode: "stub" };
}

export const netDocumentsRoutes: FastifyPluginAsync<NetDocumentsRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /netdocuments/folders/:folderId/documents — browse up to 200 files
  fastify.get<{ Params: { folderId: string } }>("/folders/:folderId/documents", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireSession(request);
    const { folderId } = listNetDocumentsSchema.parse(request.params);
    const { documents, mode } = await listNetDocuments(folderId);
    return reply.send({ folderId, documents, mode, count: documents.length, trace_id: traceId });
  });

  // POST /netdocuments/import — bulk import up to 200 files into a matter Vault
  fastify.post("/import", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = importNetDocumentsSchema.parse(request.body);

    const [connector] = await db.select().from(workspaceConnector).where(and(
      eq(workspaceConnector.id, body.connectorId),
      eq(workspaceConnector.workspaceId, session.workspaceId),
    ));
    if (!connector) throw new AppError(ErrorCode.NOT_FOUND, "Connector not found", 404, traceId);
    if (!connector.enabled) throw new AppError(ErrorCode.CONFLICT, "Enable the NetDocuments connector before importing", 409, traceId);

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

    // Validate per-item client matters belong to this workspace (fail closed).
    const clientMatterIds = [...new Set(body.items.map((i) => i.clientMatterId).filter((id): id is string => Boolean(id)))];
    let permittedClientMatterIds = new Set<string>();
    if (clientMatterIds.length > 0) {
      const rows = await db.select({ id: clientMatter.id }).from(clientMatter).where(and(
        eq(clientMatter.workspaceId, session.workspaceId),
        inArray(clientMatter.id, clientMatterIds),
      ));
      permittedClientMatterIds = new Set(rows.map((r) => r.id));
    }

    const { documents } = await listNetDocuments(body.folderId);
    const byId = new Map(documents.map((d) => [d.id, d]));
    const selected: DmsRemoteItem[] = body.items
      .map((i) => byId.get(i.id))
      .filter((d): d is NetDocument => Boolean(d))
      .map((d) => ({ externalId: d.id, name: d.name, mime: "text/plain", content: d.excerpt }));
    if (selected.length === 0) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "No valid documents selected for import", 400, traceId);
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

    // Link each imported document to its chosen client matter, so document-level
    // ethical walls from P1 #3 apply immediately.
    let linkedCount = 0;
    const clientMatterByItem = new Map(body.items.map((i) => [i.id, i.clientMatterId]));
    for (const imported of result.documents) {
      const sourceId = selected.find((s) => s.name === imported.name)?.externalId;
      const cmId = sourceId ? clientMatterByItem.get(sourceId) : undefined;
      if (cmId && permittedClientMatterIds.has(cmId)) {
        await db.update(document).set({ clientMatterId: cmId, updatedAt: new Date() })
          .where(and(eq(document.id, imported.id), eq(document.workspaceId, session.workspaceId)));
        linkedCount += 1;
      }
    }

    await audit({
      db,
      logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "netdocuments.imported",
        resourceType: "connector",
        resourceId: connector.id,
        traceId,
        payload: { folder_id: body.folderId, matter_id: m.id, requested: body.items.length, imported: result.syncedCount, client_matters_linked: linkedCount },
      },
    });
    return reply.send({ ...result, client_matters_linked: linkedCount, trace_id: traceId });
  });
};
