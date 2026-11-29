import { FastifyPluginAsync, FastifyRequest } from "fastify";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import crypto from "node:crypto";
import { workspaceConnector } from "@harvey/db";
import type { DbClient } from "@harvey/db";
import { audit, AuditAction } from "@harvey/audit";
import {
  isMcpToolMutating,
  McpApprovalRequiredError,
  McpClient,
  McpServerUnavailableError,
} from "@harvey/mcp";
import { AppError, ErrorCode, logger } from "@harvey/shared";

export interface McpRoutesOptions {
  db: DbClient;
}

const callToolSchema = z.object({
  tool_name: z.string().min(1).max(200),
  arguments: z.record(z.unknown()).default({}),
  approved: z.boolean().optional(),
});

function resolveServerEndpoint(connectorName: string): string {
  const envKey = `MCP_URL_${connectorName.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
  return process.env[envKey]?.trim() ?? "";
}

function resolveServerToken(connectorName: string): string | undefined {
  const envKey = `MCP_TOKEN_${connectorName.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
  return process.env[envKey]?.trim();
}

export const mcpRoutes: FastifyPluginAsync<McpRoutesOptions> = async (fastify, opts) => {
  const { db } = opts;

  function requireSession(request: FastifyRequest) {
    const session = request.session;
    if (!session) throw new AppError(ErrorCode.UNAUTHORIZED, "No session", 401, request.id);
    return session;
  }

  // GET /mcp/servers — list workspace MCP connectors
  fastify.get("/servers", async (request) => {
    const session = requireSession(request);
    const rows = await db
      .select()
      .from(workspaceConnector)
      .where(and(eq(workspaceConnector.workspaceId, session.workspaceId), eq(workspaceConnector.kind, "MCP")));

    return {
      servers: rows.map((r) => ({
        id: r.id,
        name: r.name,
        enabled: r.enabled,
        health: r.health,
        configured: Boolean(resolveServerEndpoint(r.name)),
      })),
    };
  });

  // POST /mcp/servers/:id/tools — discover tools on an enabled MCP server
  fastify.post<{ Params: { id: string } }>("/servers/:id/tools", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);

    const [conn] = await db
      .select()
      .from(workspaceConnector)
      .where(
        and(
          eq(workspaceConnector.id, request.params.id),
          eq(workspaceConnector.workspaceId, session.workspaceId),
          eq(workspaceConnector.kind, "MCP"),
        ),
      );
    if (!conn) throw new AppError(ErrorCode.NOT_FOUND, "MCP server not found", 404, traceId);

    const client = new McpClient({
      id: conn.id,
      name: conn.name,
      endpointUrl: resolveServerEndpoint(conn.name),
      authToken: resolveServerToken(conn.name),
      enabled: conn.enabled,
    });

    try {
      const tools = await client.listTools();
      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.MCP_SERVER_DISCOVERED,
          resourceType: "workspace_connector",
          resourceId: conn.id,
          traceId,
          payload: { server: conn.name, tools_count: tools.length },
        },
      });
      return {
        tools: tools.map((t) => ({
          ...t,
          is_mutating: isMcpToolMutating(t),
        })),
      };
    } catch (err) {
      if (err instanceof McpServerUnavailableError) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, err.message, 502, traceId);
      }
      throw err;
    }
  });

  // POST /mcp/servers/:id/call — invoke an MCP tool (mutating tools require approved: true)
  fastify.post<{ Params: { id: string } }>("/servers/:id/call", async (request) => {
    const traceId = request.id ?? crypto.randomUUID();
    const session = requireSession(request);
    const body = callToolSchema.parse(request.body);

    const [conn] = await db
      .select()
      .from(workspaceConnector)
      .where(
        and(
          eq(workspaceConnector.id, request.params.id),
          eq(workspaceConnector.workspaceId, session.workspaceId),
          eq(workspaceConnector.kind, "MCP"),
        ),
      );
    if (!conn) throw new AppError(ErrorCode.NOT_FOUND, "MCP server not found", 404, traceId);

    const client = new McpClient({
      id: conn.id,
      name: conn.name,
      endpointUrl: resolveServerEndpoint(conn.name),
      authToken: resolveServerToken(conn.name),
      enabled: conn.enabled,
    });

    try {
      const tools = await client.listTools();
      const descriptor = tools.find((t) => t.name === body.tool_name);
      if (!descriptor) {
        throw new AppError(ErrorCode.NOT_FOUND, `MCP tool "${body.tool_name}" not found`, 404, traceId);
      }

      const result = await client.callTool({
        toolName: body.tool_name,
        args: body.arguments,
        approved: body.approved,
        toolDescriptor: descriptor,
      });

      await audit({
        db,
        logger,
        event: {
          workspaceId: session.workspaceId,
          actorId: session.userId,
          action: AuditAction.MCP_TOOL_CALLED,
          resourceType: "workspace_connector",
          resourceId: conn.id,
          traceId,
          payload: { server: conn.name, tool: body.tool_name, mutating: isMcpToolMutating(descriptor) },
        },
      });

      return { result };
    } catch (err) {
      if (err instanceof McpApprovalRequiredError) {
        throw new AppError(ErrorCode.CONFLICT, err.message, 409, traceId);
      }
      if (err instanceof McpServerUnavailableError) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, err.message, 502, traceId);
      }
      throw err;
    }
  });
};
