export interface McpToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
}

export interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  annotations?: McpToolAnnotations;
}

export interface McpServerConfig {
  id: string;
  name: string;
  endpointUrl: string;
  authToken?: string;
  enabled: boolean;
}

export class McpApprovalRequiredError extends Error {
  readonly statusCode = 409;
  constructor(public readonly toolName: string) {
    super(`MCP tool "${toolName}" requires human approval before execution`);
    this.name = "McpApprovalRequiredError";
  }
}

export class McpServerUnavailableError extends Error {
  readonly statusCode = 502;
  constructor(message: string) {
    super(message);
    this.name = "McpServerUnavailableError";
  }
}

/** Fail-closed safety: every MCP tool defaults to mutating unless readOnlyHint === true. */
export function isMcpToolMutating(tool: Pick<McpToolDescriptor, "annotations">): boolean {
  return tool.annotations?.readOnlyHint !== true;
}

export class McpClient {
  private reqCounter = 1;

  constructor(private readonly server: McpServerConfig, private readonly timeoutMs = 6000) {}

  private async rpc<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    if (!this.server.enabled) {
      throw new McpServerUnavailableError(`MCP server "${this.server.name}" is disabled`);
    }
    if (!this.server.endpointUrl) {
      throw new McpServerUnavailableError(`MCP server "${this.server.name}" has no endpointUrl`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
      };
      if (this.server.authToken) {
        headers["Authorization"] = `Bearer ${this.server.authToken}`;
      }

      const res = await fetch(this.server.endpointUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: this.reqCounter++,
          method,
          params,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new McpServerUnavailableError(`MCP server "${this.server.name}" returned HTTP ${res.status}`);
      }

      const payload = (await res.json()) as {
        result?: T;
        error?: { code?: number; message?: string };
      };
      if (payload.error) {
        throw new McpServerUnavailableError(payload.error.message ?? "MCP JSON-RPC error");
      }
      return payload.result as T;
    } catch (err) {
      if (err instanceof McpServerUnavailableError) throw err;
      throw new McpServerUnavailableError(
        err instanceof Error ? err.message : "MCP server request failed",
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async listTools(): Promise<McpToolDescriptor[]> {
    const res = await this.rpc<{ tools?: McpToolDescriptor[] }>("tools/list");
    return Array.isArray(res?.tools) ? res.tools : [];
  }

  async callTool(params: {
    toolName: string;
    args: Record<string, unknown>;
    approved?: boolean;
    toolDescriptor?: McpToolDescriptor;
  }): Promise<{ content: unknown[]; isError?: boolean }> {
    const mutating = params.toolDescriptor ? isMcpToolMutating(params.toolDescriptor) : true;
    if (mutating && !params.approved) {
      throw new McpApprovalRequiredError(params.toolName);
    }
    return this.rpc<{ content: unknown[]; isError?: boolean }>("tools/call", {
      name: params.toolName,
      arguments: params.args,
    });
  }
}
