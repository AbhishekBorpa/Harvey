import { afterEach, describe, expect, it, vi } from "vitest";
import { AnthropicProvider, OpenAiProvider, StubProvider, embedText, getProvider } from "./index";

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env["ANTHROPIC_API_KEY"];
  delete process.env["OPENAI_API_KEY"];
});

describe("model providers", () => {
  it("uses the Anthropic provider when an Anthropic key is configured", () => {
    process.env["ANTHROPIC_API_KEY"] = "test-anthropic-key";
    expect(getProvider()).toBeInstanceOf(AnthropicProvider);
  });

  it("uses the OpenAI provider when only an OpenAI key is configured", () => {
    process.env["OPENAI_API_KEY"] = "test-openai-key";
    expect(getProvider()).toBeInstanceOf(OpenAiProvider);
  });

  it("fails closed to the stub only when no provider key is configured", () => {
    expect(getProvider()).toBeInstanceOf(StubProvider);
  });

  it("Anthropic provider sends system and conversation content", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({
        content: [{ type: "text", text: "Grounded answer" }],
        usage: { input_tokens: 12, output_tokens: 3 },
        model: "claude-test",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));
    const provider = new AnthropicProvider("test-key", "claude-test");
    const result = await provider.complete({
      model: "stub",
      messages: [
        { role: "system", content: "Use the sources" },
        { role: "user", content: "What does the contract say?" },
      ],
    });

    expect(result.text).toBe("Grounded answer");
    expect(result.tokensIn).toBe(12);
    expect(result.tokensOut).toBe(3);
    expect(fetchMock).toHaveBeenCalledOnce();
    const request = fetchMock.mock.calls[0]?.[1];
    const body = JSON.parse(String(request?.body));
    expect(body.model).toBe("claude-test");
    expect(body.system).toBe("Use the sources");
    expect(body.messages).toEqual([
      { role: "user", content: "What does the contract say?" },
    ]);
  });

  it("OpenAI provider parses a completion and usage", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({
        choices: [{ message: { content: "OpenAI answer" } }],
        usage: { prompt_tokens: 20, completion_tokens: 4 },
        model: "gpt-test",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));
    const provider = new OpenAiProvider("test-key", "gpt-test");
    const result = await provider.complete({
      model: "stub",
      messages: [{ role: "user", content: "Summarize" }],
    });
    expect(result).toEqual({
      text: "OpenAI answer",
      tokensIn: 20,
      tokensOut: 4,
      model: "gpt-test",
    });
  });

  it("embeds text through the OpenAI embeddings endpoint", async () => {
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
});
