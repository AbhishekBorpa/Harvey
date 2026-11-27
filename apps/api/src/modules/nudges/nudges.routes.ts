import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, eq, inArray } from "drizzle-orm";
import {
  matter, reviewTable, agent, libraryItem, workspaceConnector,
} from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { logger, AppError, ErrorCode } from "@harvey/shared";
import { audit } from "@harvey/audit";
import { filter } from "@harvey/permissions";
import crypto from "node:crypto";
import { suggestNudgesSchema } from "./nudges.schemas";

export interface NudgesRoutesOptions { db: DbClient; }

export interface Nudge {
  kind: "matter" | "review_table" | "agent" | "knowledge" | "connector";
  id: string;
  label: string;
  hint: string;
  score: number;
  action: { type: "attach_matter" | "attach_table" | "run_agent" | "attach_connector" | "open_library"; id: string };
}

const STOP = new Set(["the", "and", "for", "with", "that", "this", "from", "into", "what", "does", "about", "please", "show", "find"]);

function tokenize(query: string): string[] {
  return query.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t));
}

function score(name: string, hint: string, tokens: string[]): number {
  const hay = `${name} ${hint}`.toLowerCase();
  return tokens.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
}

export const nudgesRoutes: FastifyPluginAsync<NudgesRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // POST /nudges/suggest — suggest relevant vaults, tables, knowledge, connectors, agents
  fastify.post("/suggest", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = suggestNudgesSchema.parse(request.body);
    const tokens = tokenize(body.query);
    const suggestions: Nudge[] = [];

    const permittedMatterIds = await filter({
      db, logger,
      user: { id: session.userId, workspaceId: session.workspaceId },
      resourceType: "matter", resourceIds: [], action: "read",
    });

    if (permittedMatterIds.length > 0) {
      // Matters / vaults
      const matters = await db.select().from(matter).where(and(
        eq(matter.workspaceId, session.workspaceId),
        inArray(matter.id, permittedMatterIds),
      ));
      for (const m of matters) {
        const s = score(m.name, m.client ?? "", tokens);
        if (s > 0) suggestions.push({
          kind: "matter", id: m.id, label: m.name, hint: `Matter · ${m.client}`, score: s,
          action: { type: "attach_matter", id: m.id },
        });
      }

      // Review tables scoped to permitted matters
      const tables = await db.select().from(reviewTable).where(and(
        eq(reviewTable.workspaceId, session.workspaceId),
      ));
      for (const t of tables) {
        if (t.matterId && !permittedMatterIds.includes(t.matterId)) continue;
        const s = score(t.name, "", tokens);
        if (s > 0) suggestions.push({
          kind: "review_table", id: t.id, label: t.name, hint: "Review table", score: s,
          action: { type: "attach_table", id: t.id },
        });
      }
    }

    // Agents
    const agents = await db.select().from(agent).where(and(
      eq(agent.workspaceId, session.workspaceId),
    ));
    for (const a of agents) {
      const s = score(a.name, a.instructions ?? "", tokens);
      if (s > 0) suggestions.push({
        kind: "agent", id: a.id, label: a.name, hint: "Agent", score: s,
        action: { type: "run_agent", id: a.id },
      });
    }

    // Library items (knowledge sources / playbooks / prompts / templates)
    const items = await db.select().from(libraryItem).where(and(
      eq(libraryItem.workspaceId, session.workspaceId),
    ));
    for (const item of items) {
      const s = score(item.title, item.body ?? "", tokens);
      if (s > 0) suggestions.push({
        kind: "knowledge", id: item.id, label: item.title, hint: `Library · ${item.kind}`, score: s,
        action: { type: "open_library", id: item.id },
      });
    }

    // Enabled connectors (only those the admin has enabled)
    const connectors = await db.select().from(workspaceConnector).where(and(
      eq(workspaceConnector.workspaceId, session.workspaceId),
      eq(workspaceConnector.enabled, true),
    ));
    for (const c of connectors) {
      const s = score(c.name, "", tokens);
      if (s > 0) suggestions.push({
        kind: "connector", id: c.id, label: c.name, hint: `Connector · ${c.kind}`, score: s,
        action: { type: "attach_connector", id: c.id },
      });
    }

    suggestions.sort((a, b) => b.score - a.score);
    const top = suggestions.slice(0, 8);
    await audit({
      db, logger,
      event: {
        workspaceId: session.workspaceId,
        actorId: session.userId,
        action: "nudges.suggested",
        resourceType: "nudge",
        traceId,
        payload: { query: body.query.slice(0, 200), suggestion_count: top.length, kinds: [...new Set(top.map((n) => n.kind))] },
      },
    });
    return reply.send({ suggestions: top, trace_id: traceId });
  });
};
