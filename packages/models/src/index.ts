import { logger } from "@harvey/shared";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionOptions {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export interface CompletionResult {
  text: string;
  tokensIn: number;
  tokensOut: number;
  model: string;
}

export interface ModelProvider {
  name: string;
  complete(opts: CompletionOptions): Promise<CompletionResult>;
  stream?(opts: CompletionOptions, onToken: (token: string) => void): Promise<CompletionResult>;
}

export interface TranslationResult {
  text: string;
  detectedSourceLanguage: string | null;
  targetLanguage: string;
  provider: "deepl" | "stub";
}

/** Translate text with DeepL when configured. Falls back to a deterministic stub
 *  in dev/test so the translation flow is usable without a real key. */
export async function translateText(
  text: string,
  targetLanguage: string,
  sourceLanguage?: string,
): Promise<TranslationResult> {
  const apiKey = process.env["DEEPL_API_KEY"];
  if (!apiKey) {
    // Deterministic stub: keeps the workflow end-to-end testable without a key.
    return {
      text: `[${targetLanguage} translation] ${text}`,
      detectedSourceLanguage: sourceLanguage ?? null,
      targetLanguage,
      provider: "stub",
    };
  }
  const url = process.env["DEEPL_API_URL"]
    ?? (apiKey.endsWith(":fx") ? "https://api-free.deepl.com/v2/translate" : "https://api.deepl.com/v2/translate");
  const body: Record<string, string> = {
    text,
    target_lang: targetLanguage.toUpperCase(),
    ...(sourceLanguage ? { source_lang: sourceLanguage.toUpperCase() } : {}),
  };
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `DeepL-Auth-Key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`DeepL translation failed (${response.status}): ${detail.slice(0, 500)}`);
  }
  const payload = await response.json() as {
    translations?: Array<{ text?: string; detected_source_language?: string }>;
  };
  const translation = payload.translations?.[0];
  if (!translation?.text) throw new Error("DeepL returned no translation");
  return {
    text: translation.text,
    detectedSourceLanguage: translation.detected_source_language ?? sourceLanguage ?? null,
    targetLanguage,
    provider: "deepl",
  };
}

function resolveModelName(requested: string, defaultModel: string): string {
  return !requested || requested === "stub" || requested === "default" ? defaultModel : requested;
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) throw new Error("OPENAI_API_KEY is required for embeddings");
  const model = process.env["OPENAI_EMBEDDING_MODEL"] ?? "text-embedding-3-small";
  const batchSize = 64;
  const embeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model, input: batch }),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Embedding request failed (${response.status}): ${detail.slice(0, 500)}`);
    }
    const payload = await response.json() as {
      data?: Array<{ index?: number; embedding?: number[] }>;
    };
    const sorted = [...(payload.data ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    if (sorted.length !== batch.length) {
      throw new Error("Embedding provider returned mismatched vector count");
    }
    for (const item of sorted) {
      if (!item.embedding?.length) throw new Error("Embedding provider returned no vector");
      embeddings.push(item.embedding);
    }
  }
  return embeddings;
}

export async function embedText(text: string): Promise<number[]> {
  const [embedding] = await embedTexts([text]);
  if (!embedding?.length) throw new Error("Embedding provider returned no vector");
  return embedding;
}

export class StubProvider implements ModelProvider {
  name = "stub";

  async complete(opts: CompletionOptions): Promise<CompletionResult> {
    const last = opts.messages[opts.messages.length - 1]?.content ?? "";
    const text = `Based on the provided matter documents, the applicable terms are established in the record [1].`;
    return { text, tokensIn: last.length, tokensOut: text.length, model: opts.model };
  }

  async stream(opts: CompletionOptions, onToken: (token: string) => void): Promise<CompletionResult> {
    const result = await this.complete(opts);
    for (const token of result.text.split(" ")) {
      onToken(token + " ");
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return result;
  }
}

export class SarvamProvider implements ModelProvider {
  name = "sarvam";

  constructor(
    private readonly apiKey: string,
    private readonly defaultModel = process.env["SARVAM_MODEL"] ?? "sarvam-105b-conversations",
  ) {}

  private async request(opts: CompletionOptions, stream: boolean): Promise<Response> {
    const response = await fetch("https://api.sarvam.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "api-subscription-key": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: resolveModelName(opts.model, this.defaultModel),
        messages: opts.messages,
        temperature: opts.temperature,
        max_tokens: opts.maxTokens,
        stream,
      }),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Sarvam request failed (${response.status}): ${detail.slice(0, 500)}`);
    }
    return response;
  }

  async complete(opts: CompletionOptions): Promise<CompletionResult> {
    const response = await this.request(opts, false);
    const json = (await response.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const choice = json.choices?.[0]?.message?.content ?? "";
    return {
      text: choice,
      tokensIn: json.usage?.prompt_tokens ?? 0,
      tokensOut: json.usage?.completion_tokens ?? 0,
      model: json.model ?? resolveModelName(opts.model, this.defaultModel),
    };
  }

  async stream(opts: CompletionOptions, onToken: (token: string) => void): Promise<CompletionResult> {
    const response = await this.request(opts, true);
    if (!response.body) throw new Error("Sarvam returned an empty stream");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let answer = "";
    let tokensIn = 0;
    let tokensOut = 0;
    let model = resolveModelName(opts.model, this.defaultModel);

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const chunk = JSON.parse(data) as {
            model?: string;
            choices?: Array<{ delta?: { content?: string } }>;
            usage?: { prompt_tokens?: number; completion_tokens?: number };
          };
          model = chunk.model ?? model;
          if (chunk.usage?.prompt_tokens) tokensIn = chunk.usage.prompt_tokens;
          if (chunk.usage?.completion_tokens) tokensOut = chunk.usage.completion_tokens;
          const token = chunk.choices?.[0]?.delta?.content ?? "";
          if (token) {
            answer += token;
            onToken(token);
          }
        } catch {
          // ignore transient json parse errors in streaming chunks
        }
      }
    }
    return {
      text: answer,
      tokensIn: tokensIn || answer.length,
      tokensOut: tokensOut || answer.length,
      model,
    };
  }
}

export class AnthropicProvider implements ModelProvider {
  name = "anthropic";

  constructor(
    private readonly apiKey: string,
    private readonly defaultModel = process.env["ANTHROPIC_MODEL"] ?? "claude-sonnet-4-6",
  ) {}

  private buildBody(opts: CompletionOptions, stream: boolean) {
    const systemText = opts.messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");
    const nonSystem = opts.messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
    return {
      model: resolveModelName(opts.model, this.defaultModel),
      max_tokens: opts.maxTokens ?? 2048,
      ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
      ...(systemText ? { system: systemText } : {}),
      messages: nonSystem,
      stream,
    };
  }

  private async request(opts: CompletionOptions, stream: boolean): Promise<Response> {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(this.buildBody(opts, stream)),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Anthropic request failed (${response.status}): ${detail.slice(0, 500)}`);
    }
    return response;
  }

  async complete(opts: CompletionOptions): Promise<CompletionResult> {
    const response = await this.request(opts, false);
    const json = (await response.json()) as {
      model?: string;
      content?: Array<{ type?: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const text = (json.content ?? [])
      .filter((c) => c.type === "text" && c.text)
      .map((c) => c.text!)
      .join("");
    return {
      text,
      tokensIn: json.usage?.input_tokens ?? 0,
      tokensOut: json.usage?.output_tokens ?? 0,
      model: json.model ?? resolveModelName(opts.model, this.defaultModel),
    };
  }

  async stream(opts: CompletionOptions, onToken: (token: string) => void): Promise<CompletionResult> {
    const response = await this.request(opts, true);
    if (!response.body) throw new Error("Anthropic returned an empty stream");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let answer = "";
    let tokensIn = 0;
    let tokensOut = 0;
    let model = resolveModelName(opts.model, this.defaultModel);

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const evt = JSON.parse(data) as {
            type?: string;
            message?: { model?: string; usage?: { input_tokens?: number } };
            delta?: { type?: string; text?: string };
            usage?: { output_tokens?: number };
          };
          if (evt.message?.model) model = evt.message.model;
          if (evt.message?.usage?.input_tokens) tokensIn = evt.message.usage.input_tokens;
          if (evt.usage?.output_tokens) tokensOut = evt.usage.output_tokens;
          if (evt.type === "content_block_delta" && evt.delta?.text) {
            answer += evt.delta.text;
            onToken(evt.delta.text);
          }
        } catch {
          // ignore transient json parse errors
        }
      }
    }
    return {
      text: answer,
      tokensIn: tokensIn || answer.length,
      tokensOut: tokensOut || answer.length,
      model,
    };
  }
}

export class OpenAIProvider implements ModelProvider {
  name = "openai";

  constructor(
    private readonly apiKey: string,
    private readonly defaultModel = process.env["OPENAI_MODEL"] ?? "gpt-4o",
  ) {}

  private async request(opts: CompletionOptions, stream: boolean): Promise<Response> {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: resolveModelName(opts.model, this.defaultModel),
        messages: opts.messages,
        temperature: opts.temperature,
        max_tokens: opts.maxTokens,
        stream,
      }),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`OpenAI request failed (${response.status}): ${detail.slice(0, 500)}`);
    }
    return response;
  }

  async complete(opts: CompletionOptions): Promise<CompletionResult> {
    const response = await this.request(opts, false);
    const json = (await response.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    return {
      text: json.choices?.[0]?.message?.content ?? "",
      tokensIn: json.usage?.prompt_tokens ?? 0,
      tokensOut: json.usage?.completion_tokens ?? 0,
      model: json.model ?? resolveModelName(opts.model, this.defaultModel),
    };
  }

  async stream(opts: CompletionOptions, onToken: (token: string) => void): Promise<CompletionResult> {
    const response = await this.request(opts, true);
    if (!response.body) throw new Error("OpenAI returned an empty stream");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let answer = "";
    let tokensIn = 0;
    let tokensOut = 0;
    let model = resolveModelName(opts.model, this.defaultModel);

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const chunk = JSON.parse(data) as {
            model?: string;
            choices?: Array<{ delta?: { content?: string } }>;
            usage?: { prompt_tokens?: number; completion_tokens?: number };
          };
          model = chunk.model ?? model;
          if (chunk.usage?.prompt_tokens) tokensIn = chunk.usage.prompt_tokens;
          if (chunk.usage?.completion_tokens) tokensOut = chunk.usage.completion_tokens;
          const token = chunk.choices?.[0]?.delta?.content ?? "";
          if (token) {
            answer += token;
            onToken(token);
          }
        } catch {
          // ignore transient json parse errors
        }
      }
    }
    return {
      text: answer,
      tokensIn: tokensIn || answer.length,
      tokensOut: tokensOut || answer.length,
      model,
    };
  }
}

export function getProvider(): ModelProvider {
  if (process.env["ANTHROPIC_API_KEY"]) {
    return new AnthropicProvider(process.env["ANTHROPIC_API_KEY"]);
  }
  if (process.env["OPENAI_API_KEY"]) {
    return new OpenAIProvider(process.env["OPENAI_API_KEY"]);
  }
  if (process.env["SARVAM_API_KEY"]) {
    return new SarvamProvider(process.env["SARVAM_API_KEY"]);
  }
  throw new Error("No LLM provider API key configured (ANTHROPIC_API_KEY, OPENAI_API_KEY, or SARVAM_API_KEY). Set a provider key before running the API or worker.");
}

export { ocrImage } from "./ocr";
export {
  MODEL_PRICING_PER_1M,
  getModelPrice,
  computeCompletionCostUsd,
  type ModelPrice,
} from "./pricing";
export {
  TASK_ROUTING_TABLE,
  getConfiguredProviderMap,
  resolveModelCandidates,
  completeWithFallback,
  streamWithFallback,
  NoPermittedModelError,
  type ProviderId,
  type RoutingTask,
  type ModelCandidate,
  type RoutedCompletionResult,
} from "./router";
export {
  completeStructured,
  extractJsonText,
  StructuredOutputError,
  type StructuredSchema,
} from "./structured";
export { renderPromptTemplate } from "./prompts";
export { logger };
