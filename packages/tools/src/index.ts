import { logger } from "@harvey/shared";

export interface ToolResult {
  ok: boolean;
  output: string;
}

export interface Tool {
  name: string;
  execute(args: Record<string, unknown>): Promise<ToolResult>;
}

// Tool registry — extend by pushing Tool instances.
export const tools: Tool[] = [];

export async function executeTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const tool = tools.find((t) => t.name === name);
  if (!tool) {
    return { ok: false, output: `tool not found: ${name}` };
  }
  try {
    return await tool.execute(args);
  } catch (err) {
    logger.error({ err, tool: name }, "tool.execute failed");
    return { ok: false, output: (err as Error).message };
  }
}