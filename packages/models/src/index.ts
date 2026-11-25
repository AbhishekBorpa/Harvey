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

export async function embedText(text: string): Promise<number[]> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) throw new Error("OPENAI_API_KEY is required for embeddings");
  const response = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env["OPENAI_EMBEDDING_MODEL"] ?? "text-embedding-3-small",
      input: text,
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Embedding request failed (${response.status}): ${detail.slice(0, 500)}`);
  }
  const payload = await response.json() as {
    data?: Array<{ embedding?: number[] }>;
  };
  const embedding = payload.data?.[0]?.embedding;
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
        model: opts.model === "stub" ? this.defaultModel : opts.model,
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
      model: json.model ?? (opts.model === "stub" ? this.defaultModel : opts.model),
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
    let model = opts.model === "stub" ? this.defaultModel : opts.model;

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

export function getProvider(): ModelProvider {
  if (process.env["SARVAM_API_KEY"]) {
    return new SarvamProvider(process.env["SARVAM_API_KEY"]);
  }
  if (process.env["NODE_ENV"] === "production") {
    throw new Error("SARVAM_API_KEY is not configured for production");
  }
  logger.warn("SARVAM_API_KEY is not configured; using stub provider");
  return new StubProvider();
}

export { logger };
