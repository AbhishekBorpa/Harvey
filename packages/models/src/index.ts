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
    const text = `Stub response to: ${last.slice(0, 80)}`;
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

export class OpenAiProvider implements ModelProvider {
  name = "openai";

  constructor(
    private readonly apiKey: string,
    private readonly defaultModel = process.env["OPENAI_MODEL"] ?? "gpt-4o-mini",
  ) {}

  private async request(opts: CompletionOptions, stream: boolean): Promise<Response> {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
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
      throw new Error(`OpenAI request failed (${response.status}): ${detail.slice(0, 500)}`);
    }
    return response;
  }

  async complete(opts: CompletionOptions): Promise<CompletionResult> {
    const response = await this.request(opts, false);
    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
      model?: string;
    };
    return {
      text: payload.choices?.[0]?.message?.content ?? "",
      tokensIn: payload.usage?.prompt_tokens ?? 0,
      tokensOut: payload.usage?.completion_tokens ?? 0,
      model: payload.model ?? this.defaultModel,
    };
  }

  async stream(opts: CompletionOptions, onToken: (token: string) => void): Promise<CompletionResult> {
    const response = await this.request(opts, true);
    if (!response.body) throw new Error("OpenAI returned an empty stream");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let answer = "";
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
        if (data === "[DONE]") continue;
        const event = JSON.parse(data) as {
          model?: string;
          choices?: Array<{ delta?: { content?: string } }>;
        };
        model = event.model ?? model;
        const token = event.choices?.[0]?.delta?.content;
        if (token) {
          answer += token;
          onToken(token);
        }
      }
    }
    return { text: answer, tokensIn: 0, tokensOut: 0, model };
  }
}

export class AnthropicProvider implements ModelProvider {
  name = "anthropic";

  constructor(
    private readonly apiKey: string,
    private readonly defaultModel = process.env["ANTHROPIC_MODEL"] ?? "claude-sonnet-4-20250514",
  ) {}

  async complete(opts: CompletionOptions): Promise<CompletionResult> {
    const system = opts.messages
      .filter((message) => message.role === "system")
      .map((message) => message.content)
      .join("\n\n");
    const messages = opts.messages
      .filter((message) => message.role !== "system")
      .map((message) => ({
        role: message.role === "assistant" ? "assistant" as const : "user" as const,
        content: message.content,
      }));
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: opts.model === "stub" ? this.defaultModel : opts.model,
        max_tokens: opts.maxTokens ?? 4096,
        system,
        messages,
        temperature: opts.temperature,
      }),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Anthropic request failed (${response.status}): ${detail.slice(0, 500)}`);
    }
    const payload = await response.json() as {
      content?: Array<{ type?: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
      model?: string;
    };
    const text = payload.content
      ?.filter((item) => item.type === "text")
      .map((item) => item.text ?? "")
      .join("") ?? "";
    return {
      text,
      tokensIn: payload.usage?.input_tokens ?? 0,
      tokensOut: payload.usage?.output_tokens ?? 0,
      model: payload.model ?? this.defaultModel,
    };
  }

  async stream(opts: CompletionOptions, onToken: (token: string) => void): Promise<CompletionResult> {
    const result = await this.complete(opts);
    const chunks = result.text.match(/.{1,24}/gs) ?? [];
    for (const chunk of chunks) {
      onToken(chunk);
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return result;
  }
}

export function getProvider(): ModelProvider {
  if (process.env["ANTHROPIC_API_KEY"]) {
    return new AnthropicProvider(process.env["ANTHROPIC_API_KEY"]);
  }
  if (process.env["OPENAI_API_KEY"]) {
    return new OpenAiProvider(process.env["OPENAI_API_KEY"]);
  }
  logger.warn("no model API key configured; using stub provider");
  return new StubProvider();
}

export { logger };
