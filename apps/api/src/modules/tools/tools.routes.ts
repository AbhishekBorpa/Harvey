import { FastifyPluginAsync, FastifyRequest } from "fastify";
import crypto from "node:crypto";
import type { DbClient } from "@harvey/db";
import { AppError, ErrorCode } from "@harvey/shared";
import { listTools, getTool } from "@harvey/tools";
import { toolQuerySchema, type ToolQuery } from "./tools.schemas";

export interface ToolsRoutesOptions {
  db: DbClient;
}

export const toolsRoutes: FastifyPluginAsync<ToolsRoutesOptions> = async (fastify, _opts) => {
  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /tools — list all tools in registry with parameter schemas and mutating status
  fastify.get<{ Querystring: ToolQuery }>("/", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireSession(request);
    const query = toolQuerySchema.parse(request.query ?? {});

    let tools = listTools().map((t) => ({
      name: t.name,
      description: t.description,
      is_mutating: t.isMutating,
      parameters: t.parameters,
    }));

    if (query.mutating !== undefined) {
      const isMutating = query.mutating === "true";
      tools = tools.filter((t) => t.is_mutating === isMutating);
    }

    return reply.send({ tools, trace_id: traceId });
  });

  // GET /tools/:name — get single tool definition
  fastify.get<{ Params: { name: string } }>("/:name", async (request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();
    requireSession(request);
    const tool = getTool(request.params.name);

    if (!tool) {
      throw new AppError(ErrorCode.NOT_FOUND, `Tool not found: ${request.params.name}`, 404, traceId);
    }

    return reply.send({
      tool: {
        name: tool.name,
        description: tool.description,
        is_mutating: tool.isMutating,
        parameters: tool.parameters,
      },
      trace_id: traceId,
    });
  });
};
