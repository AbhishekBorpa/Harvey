import { logger, startAiSpan } from "@harvey/shared";
import { computeCompletionCostUsd } from "./pricing";
import {
  AnthropicProvider,
  OpenAIProvider,
  SarvamProvider,
  type CompletionOptions,
  type CompletionResult,
  type ModelProvider,
} from "./index";

export type ProviderId = "anthropic" | "openai" | "sarvam";
export type RoutingTask =
  | "assistant_qa"
  | "legal_research"
  | "extraction"
  | "drafting"
  | "agent_step";

export interface ModelCandidate {
  provider: ProviderId;
  model: string;
}

export class NoPermittedModelError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NoPermittedModelError";
  }
}

export const TASK_ROUTING_TABLE: Record<RoutingTask, ModelCandidate[]> = {
  assistant_qa: [
    { provider: "anthropic", model: "claude-sonnet-4-20250514" },
    { provider: "openai", model: "gpt-4o" },
    { provider: "sarvam", model: "sarvam-m" },
  ],
  legal_research: [
    { provider: "anthropic", model: "claude-sonnet-4-20250514" },
    { provider: "openai", model: "gpt-4o" },
    { provider: "sarvam", model: "sarvam-m" },
  ],
  drafting: [
    { provider: "anthropic", model: "claude-sonnet-4-20250514" },
    { provider: "openai", model: "gpt-4o" },
    { provider: "sarvam", model: "sarvam-m" },
  ],
  extraction: [
    { provider: "openai", model: "gpt-4o-mini" },
    { provider: "anthropic", model: "claude-haiku-4-5-20251001" },
    { provider: "sarvam", model: "sarvam-m" },
  ],
  agent_step: [
    { provider: "anthropic", model: "claude-sonnet-4-20250514" },
    { provider: "openai", model: "gpt-4o" },
    { provider: "sarvam", model: "sarvam-m" },
  ],
};

export function getConfiguredProviderMap(
  overrides?: Partial<Record<ProviderId, ModelProvider>>,
): Partial<Record<ProviderId, ModelProvider>> {
  const map: Partial<Record<ProviderId, ModelProvider>> = {};
  if (overrides?.anthropic) map.anthropic = overrides.anthropic;
  else if (process.env["ANTHROPIC_API_KEY"]) map.anthropic = new AnthropicProvider(process.env["ANTHROPIC_API_KEY"]);

  if (overrides?.openai) map.openai = overrides.openai;
  else if (process.env["OPENAI_API_KEY"]) map.openai = new OpenAIProvider(process.env["OPENAI_API_KEY"]);

  if (overrides?.sarvam) map.sarvam = overrides.sarvam;
  else if (process.env["SARVAM_API_KEY"]) map.sarvam = new SarvamProvider(process.env["SARVAM_API_KEY"]);

  return map;
}

function inferProviderForModel(model: string): ProviderId | null {
  const lower = model.toLowerCase();
  if (lower.startsWith("claude")) return "anthropic";
  if (lower.startsWith("gpt") || lower.startsWith("o1") || lower.startsWith("o3") || lower.startsWith("o4")) {
    return "openai";
  }
  if (lower.startsWith("sarvam")) return "sarvam";
  return null;
}

function isAllowedCandidate(candidate: ModelCandidate, allowedModels?: string[]): boolean {
  if (!allowedModels || allowedModels.length === 0) return true;
  const set = new Set(allowedModels.map((m) => m.trim().toLowerCase()));
  return (
    set.has(candidate.model.toLowerCase()) ||
    set.has(candidate.provider.toLowerCase()) ||
    set.has(`${candidate.provider}:${candidate.model}`.toLowerCase())
  );
}

export function resolveModelCandidates(params: {
  task: RoutingTask;
  preferredModel?: string | null;
  allowedModels?: string[];
  providerOverrides?: Partial<Record<ProviderId, ModelProvider>>;
}): Array<{ candidate: ModelCandidate; instance: ModelProvider }> {
  const configured = getConfiguredProviderMap(params.providerOverrides);
  const baseList = [...TASK_ROUTING_TABLE[params.task]];

  if (params.preferredModel && params.preferredModel !== "stub" && params.preferredModel !== "default") {
    const inferred = inferProviderForModel(params.preferredModel);
    if (inferred) {
      baseList.unshift({ provider: inferred, model: params.preferredModel });
    }
  }

  const seen = new Set<string>();
  const resolved: Array<{ candidate: ModelCandidate; instance: ModelProvider }> = [];

  for (const candidate of baseList) {
    const key = `${candidate.provider}:${candidate.model}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const instance = configured[candidate.provider];
    if (!instance) continue;
    if (!isAllowedCandidate(candidate, params.allowedModels)) continue;

    resolved.push({ candidate, instance });
  }

  if (resolved.length === 0) {
    throw new NoPermittedModelError(
      params.allowedModels && params.allowedModels.length > 0
        ? `No configured LLM provider satisfies workspace allowedModels (${params.allowedModels.join(", ")})`
        : "No LLM provider API key configured (ANTHROPIC_API_KEY, OPENAI_API_KEY, or SARVAM_API_KEY)",
    );
  }

  return resolved;
}

export interface RoutedCompletionResult extends CompletionResult {
  provider: ProviderId;
  fallbackUsed: boolean;
  attemptedModels: string[];
  costUsd: number;
}

export async function completeWithFallback(
  opts: Omit<CompletionOptions, "model"> & {
    task: RoutingTask;
    preferredModel?: string | null;
    allowedModels?: string[];
    providerOverrides?: Partial<Record<ProviderId, ModelProvider>>;
  },
): Promise<RoutedCompletionResult> {
  const candidates = resolveModelCandidates({
    task: opts.task,
    preferredModel: opts.preferredModel,
    allowedModels: opts.allowedModels,
    providerOverrides: opts.providerOverrides,
  });

  const attemptedModels: string[] = [];
  let lastError: unknown;

  for (let i = 0; i < candidates.length; i++) {
    const { candidate, instance } = candidates[i]!;
    attemptedModels.push(`${candidate.provider}:${candidate.model}`);
    const span = startAiSpan({
      name: "gen_ai.completion",
      attributes: {
        "gen_ai.system": candidate.provider,
        "gen_ai.request.model": candidate.model,
        "gen_ai.task": opts.task,
      },
    });
    try {
      const result = await instance.complete({
        model: candidate.model,
        messages: opts.messages,
        temperature: opts.temperature,
        maxTokens: opts.maxTokens,
      });
      const costUsd = computeCompletionCostUsd({
        model: result.model || candidate.model,
        tokensIn: result.tokensIn,
        tokensOut: result.tokensOut,
      });
      span.end({
        "gen_ai.usage.input_tokens": result.tokensIn,
        "gen_ai.usage.output_tokens": result.tokensOut,
        "gen_ai.cost_usd": costUsd,
        "gen_ai.fallback_used": i > 0,
      });
      return {
        ...result,
        provider: candidate.provider,
        fallbackUsed: i > 0,
        attemptedModels,
        costUsd,
      };
    } catch (err) {
      span.fail(err);
      lastError = err;
      logger.warn(
        { provider: candidate.provider, model: candidate.model, err: err instanceof Error ? err.message : String(err) },
        "Model provider failed; attempting next permitted fallback",
      );
    }
  }

  throw new Error(
    `All permitted model candidates failed (${attemptedModels.join(", ")}): ${lastError instanceof Error ? lastError.message : String(lastError)}`,
  );
}

export async function streamWithFallback(
  opts: Omit<CompletionOptions, "model"> & {
    task: RoutingTask;
    preferredModel?: string | null;
    allowedModels?: string[];
    providerOverrides?: Partial<Record<ProviderId, ModelProvider>>;
  },
  onToken: (token: string) => void,
): Promise<RoutedCompletionResult> {
  const candidates = resolveModelCandidates({
    task: opts.task,
    preferredModel: opts.preferredModel,
    allowedModels: opts.allowedModels,
    providerOverrides: opts.providerOverrides,
  });

  const attemptedModels: string[] = [];
  let lastError: unknown;

  for (let i = 0; i < candidates.length; i++) {
    const { candidate, instance } = candidates[i]!;
    attemptedModels.push(`${candidate.provider}:${candidate.model}`);
    try {
      const result = instance.stream
        ? await instance.stream(
            {
              model: candidate.model,
              messages: opts.messages,
              temperature: opts.temperature,
              maxTokens: opts.maxTokens,
            },
            onToken,
          )
        : await (async () => {
            const r = await instance.complete({
              model: candidate.model,
              messages: opts.messages,
              temperature: opts.temperature,
              maxTokens: opts.maxTokens,
            });
            onToken(r.text);
            return r;
          })();

      return {
        ...result,
        provider: candidate.provider,
        fallbackUsed: i > 0,
        attemptedModels,
        costUsd: computeCompletionCostUsd({
          model: result.model || candidate.model,
          tokensIn: result.tokensIn,
          tokensOut: result.tokensOut,
        }),
      };
    } catch (err) {
      lastError = err;
      logger.warn(
        { provider: candidate.provider, model: candidate.model, err: err instanceof Error ? err.message : String(err) },
        "Streaming model provider failed; attempting next permitted fallback",
      );
    }
  }

  throw new Error(
    `All permitted streaming model candidates failed (${attemptedModels.join(", ")}): ${lastError instanceof Error ? lastError.message : String(lastError)}`,
  );
}
