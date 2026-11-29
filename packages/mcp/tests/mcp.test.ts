import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isMcpToolMutating,
  McpApprovalRequiredError,
  McpClient,
  McpServerUnavailableError,
} from "../src/index";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("McpClient", () => {
  it("defaults tools to mutating unless annotations.readOnlyHint === true", () => {
    expect(isMcpToolMutating({})).toBe(true);
    expect(isMcpToolMutating({ annotations: { readOnlyHint: false } })).toBe(true);
    expect(isMcpToolMutating({ annotations: { readOnlyHint: true } })).toBe(false);
  });

  it("fails closed when MCP server is disabled", async () => {
    const client = new McpClient({
      id: "s1",
      name: "iManage MCP",
      endpointUrl: "https://mcp.example.com/rpc",
      enabled: false,
    });

    await expect(client.listTools()).rejects.toBeInstanceOf(McpServerUnavailableError);
  });

  it("lists tools and enforces approval gate on mutating tool calls", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        jsonrpc: "2.0",
        id: 1,
        result: {
          tools: [
            { name: "search_cases", annotations: { readOnlyHint: true } },
            { name: "create_matter" },
          ],
        },
      }),
    } as Response);

    const client = new McpClient({
      id: "s1",
      name: "Legal MCP",
      endpointUrl: "https://mcp.example.com/rpc",
      enabled: true,
    });

    const tools = await client.listTools();
    expect(tools).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Unapproved mutating call fails closed
    await expect(
      client.callTool({
        toolName: "create_matter",
        args: { name: "Acme" },
        toolDescriptor: tools[1],
      }),
    ).rejects.toBeInstanceOf(McpApprovalRequiredError);

    // Read-only tool runs without approval
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        jsonrpc: "2.0",
        id: 2,
        result: { content: [{ type: "text", text: "Case result" }] },
      }),
    } as Response);

    const res = await client.callTool({
      toolName: "search_cases",
      args: { q: "Revlon" },
      toolDescriptor: tools[0],
    });
    expect(res.content).toHaveLength(1);
  });
});
