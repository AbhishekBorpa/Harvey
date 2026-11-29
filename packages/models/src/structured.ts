import {
  completeWithFallback,
  type ProviderId,
  type RoutedCompletionResult,
  type RoutingTask,
} from "./router";
import type { ChatMessage, ModelProvider } from "./index";

export interface StructuredSchema<T> {
  safeParse(input: unknown):
    | { success: true; data: T }
    | { success: false; error: { message: string } };
}

export class StructuredOutputError extends Error {
  constructor(
    message: string,
    public readonly rawOutput: string,
  ) {
    super(message);
    this.name = "StructuredOutputError";
  }
}

export function extractJsonText(raw: string): string {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(raw);
  if (fenced?.[1]) return fenced[1].trim();
  const trimmed = raw.trim();
  const firstBrace = trimmed.indexOf("{");
  const firstBracket = trimmed.indexOf("[");
  let start = -1;
  if (firstBrace >= 0 && firstBracket >= 0) start = Math.min(firstBrace, firstBracket);
  else start = Math.max(firstBrace, firstBracket);
  if (start > 0) return trimmed.slice(start);
  return trimmed;
}

export async function completeStructured<T>(params: {
  task: RoutingTask;
  schema: StructuredSchema<T>;
  messages: ChatMessage[];
  preferredModel?: string | null;
  allowedModels?: string[];
  temperature?: number;
  maxTokens?: number;
  providerOverrides?: Partial<Record<ProviderId, ModelProvider>>;
}): Promise<{ data: T; completion: RoutedCompletionResult; repaired: boolean }> {
  const first = await completeWithFallback({
    task: params.task,
    messages: params.messages,
    preferredModel: params.preferredModel,
    allowedModels: params.allowedModels,
    temperature: params.temperature ?? 0,
    maxTokens: params.maxTokens,
    providerOverrides: params.providerOverrides,
  });

  const tryParse = (raw: string): { ok: true; data: T } | { ok: false; error: string } => {
    try {
      const parsed = JSON.parse(extractJsonText(raw)) as unknown;
      const checked = params.schema.safeParse(parsed);
      if (checked.success) return { ok: true, data: checked.data };
      return { ok: false, error: checked.error.message };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Invalid JSON" };
    }
  };

  const firstAttempt = tryParse(first.text);
  if (firstAttempt.ok) {
    return { data: firstAttempt.data, completion: first, repaired: false };
  }

  // One automatic repair pass feeding the validation error back to the model
  const repair = await completeWithFallback({
    task: params.task,
    messages: [
      ...params.messages,
      { role: "assistant", content: first.text },
      {
        role: "user",
        content: `Your previous response failed JSON/schema validation (${firstAttempt.error}). Return ONLY valid JSON matching the required schema with no markdown or commentary.`,
      },
    ],
    preferredModel: params.preferredModel,
    allowedModels: params.allowedModels,
    temperature: 0,
    maxTokens: params.maxTokens,
    providerOverrides: params.providerOverrides,
  });

  const secondAttempt = tryParse(repair.text);
  if (secondAttempt.ok) {
    return {
      data: secondAttempt.data,
      completion: {
        ...repair,
        tokensIn: first.tokensIn + repair.tokensIn,
        tokensOut: first.tokensOut + repair.tokensOut,
        costUsd: Number((first.costUsd + repair.costUsd).toFixed(6)),
      },
      repaired: true,
    };
  }

  throw new StructuredOutputError(
    `Structured output validation failed after repair: ${secondAttempt.error}`,
    repair.text,
  );
}
