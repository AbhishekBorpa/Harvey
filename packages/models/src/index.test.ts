import { afterEach, describe, expect, it, vi } from "vitest";
import { AnthropicProvider, OpenAIProvider, SarvamProvider, embedText, embedTexts, getProvider } from "./index";

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env["ANTHROPIC_API_KEY"];
  delete process.env["OPENAI_API_KEY"];
  delete process.env["SARVAM_API_KEY"];
});

describe("model providers", () => {
  it("uses the Sarvam provider when a Sarvam key is configured", () => {
    process.env["SARVAM_API_KEY"] = "test-sarvam-key";
    expect(getProvider()).toBeInstanceOf(SarvamProvider);
  });

  it("throws when no provider key is configured", () => {
    expect(() => getProvider()).toThrow("No LLM provider API key configured");
  });

  it("Sarvam provider parses a completion and usage", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({
        choices: [{ message: { content: "Sarvam legal answer [1]" } }],
        usage: { prompt_tokens: 25, completion_tokens: 8 },
        model: "sarvam-105b-conversations",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));
    const provider = new SarvamProvider("test-sarvam-key", "sarvam-105b-conversations");
    const result = await provider.complete({
      model: "stub",
      messages: [{ role: "user", content: "Summarize matter" }],
    });
    expect(result).toEqual({
      text: "Sarvam legal answer [1]",
      tokensIn: 25,
      tokensOut: 8,
      model: "sarvam-105b-conversations",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    const request = fetchMock.mock.calls[0]?.[1];
    expect(request?.headers).toMatchObject({
      Authorization: "Bearer test-sarvam-key",
      "api-subscription-key": "test-sarvam-key",
    });
  });

  it("Sarvam provider streams SSE tokens", async () => {
    const sseChunks = [
      'data: {"choices":[{"delta":{"content":"Namaste"}}],"usage":{"prompt_tokens":10}}\n\n',
      'data: {"choices":[{"delta":{"content":" from"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":" Sarvam [1]"}}],"usage":{"completion_tokens":5}}\n\n',
      "data: [DONE]\n\n",
    ];
    const stream = new ReadableStream({
      start(controller) {
        for (const chunk of sseChunks) {
          controller.enqueue(new TextEncoder().encode(chunk));
        }
        controller.close();
      },
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(stream, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    }));

    const provider = new SarvamProvider("test-sarvam-key", "sarvam-105b-conversations");
    const tokens: string[] = [];
    const result = await provider.stream(
      { model: "sarvam-105b-conversations", messages: [{ role: "user", content: "Hi" }] },
      (t) => tokens.push(t),
    );

    expect(tokens.join("")).toBe("Namaste from Sarvam [1]");
    expect(result.text).toBe("Namaste from Sarvam [1]");
    expect(result.tokensIn).toBe(10);
    expect(result.tokensOut).toBe(5);
  });

  it("embeds text through the OpenAI embeddings endpoint when key is present", async () => {
    process.env["OPENAI_API_KEY"] = "test-openai-key";
    process.env["OPENAI_EMBEDDING_MODEL"] = "text-embedding-test";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({ data: [{ embedding: [0.25, -0.5, 0.75] }] }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));

    await expect(embedText("permissioned contract")).resolves.toEqual([0.25, -0.5, 0.75]);
    expect(fetchMock).toHaveBeenCalledOnce();
    const request = fetchMock.mock.calls[0]?.[1];
    expect(JSON.parse(String(request?.body)).model).toBe("text-embedding-test");
  });

  it("selects AnthropicProvider when ANTHROPIC_API_KEY is set and streams Claude SSE tokens", async () => {
    process.env["ANTHROPIC_API_KEY"] = "test-anthropic-key";
    expect(getProvider()).toBeInstanceOf(AnthropicProvider);

    const sseChunks = [
      'data: {"type":"message_start","message":{"model":"claude-sonnet-4-6","usage":{"input_tokens":14}}}\n\n',
      'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Grounded "}}\n\n',
      'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"clause [1]."}}\n\n',
      'data: {"type":"message_delta","usage":{"output_tokens":6}}\n\n',
    ];
    const stream = new ReadableStream({
      start(controller) {
        for (const chunk of sseChunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(stream, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    }));

    const provider = new AnthropicProvider("test-anthropic-key");
    const tokens: string[] = [];
    const result = await provider.stream(
      { model: "stub", messages: [{ role: "system", content: "Cite sources." }, { role: "user", content: "Check clause" }] },
      (t) => tokens.push(t),
    );
    expect(tokens.join("")).toBe("Grounded clause [1].");
    expect(result.tokensIn).toBe(14);
    expect(result.tokensOut).toBe(6);
  });

  it("selects OpenAIProvider when OPENAI_API_KEY is set and resolves 'default' model", async () => {
    process.env["OPENAI_API_KEY"] = "test-openai-key";
    const provider = getProvider();
    expect(provider).toBeInstanceOf(OpenAIProvider);

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({
        choices: [{ message: { content: "OpenAI legal answer [1]" } }],
        usage: { prompt_tokens: 12, completion_tokens: 6 },
        model: "gpt-4o",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));
    await provider.complete({ model: "default", messages: [{ role: "user", content: "Check indemnity" }] });
    const reqBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(reqBody.model).toBe("gpt-4o");
  });

  it("batches multiple texts in embedTexts()", async () => {
    process.env["OPENAI_API_KEY"] = "test-openai-key";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({
        data: [
          { index: 1, embedding: [0.2, 0.3] },
          { index: 0, embedding: [0.1, 0.4] },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));

    await expect(embedTexts(["first", "second"])).resolves.toEqual([
      [0.1, 0.4],
      [0.2, 0.3],
    ]);
    expect(fetchMock).toHaveBeenCalledOnce();
    const reqBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(reqBody.input).toEqual(["first", "second"]);
  });
});
