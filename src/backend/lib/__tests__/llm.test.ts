import { afterEach, describe, expect, it, vi } from "vitest";
import { generateObject, generateText, type LanguageModel } from "ai";
import { z } from "zod";

// llm.ts resolves the provider and model IDs at import time, so each test
// loads a fresh copy against its own env.
const loadLlm = async (env: Record<string, string | undefined>) => {
  vi.resetModules();
  vi.doMock("@backend/lib/env", () => ({ env }));
  const { llm } = await import("@backend/lib/llm");
  return llm;
};

const describeModel = (model: LanguageModel) => {
  if (typeof model === "string") throw new Error("expected a model instance");
  return { provider: model.provider, modelId: model.modelId };
};

const stubAnthropicResponse = (text: string) => {
  const fetchMock = vi.fn(
    async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(
        JSON.stringify({
          id: "msg_test",
          type: "message",
          role: "assistant",
          model: "claude-opus-5-5",
          content: [{ type: "text", text }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
        { headers: { "content-type": "application/json" } },
      ),
  );
  vi.stubGlobal("fetch", fetchMock);
  return () => {
    const [url, init] = fetchMock.mock.calls[0];
    return {
      url: String(url),
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)),
    };
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("llm", () => {
  it("defaults to OpenRouter with the existing model variables", async () => {
    const llm = await loadLlm({
      OPENROUTER_MODEL: "google/gemini-2.5-flash",
      PLAYBOOK_MODEL: "google/gemini-2.5-pro",
    });

    expect(describeModel(llm("default"))).toEqual({
      provider: "openrouter",
      modelId: "google/gemini-2.5-flash",
    });
    expect(describeModel(llm("playbook")).modelId).toBe(
      "google/gemini-2.5-pro",
    );
    expect(describeModel(llm("assistant")).modelId).toBe(
      "anthropic/claude-sonnet-4.5",
    );
  });

  it("uses the Claude API with its own model variables when LLM_PROVIDER=anthropic", async () => {
    const llm = await loadLlm({
      LLM_PROVIDER: "anthropic",
      ANTHROPIC_API_KEY: "test-key",
      ANTHROPIC_PLAYBOOK_MODEL: "claude-sonnet-5-5",
      // OpenRouter settings left in the same env must not leak through.
      OPENROUTER_MODEL: "google/gemini-2.5-flash",
      PLAYBOOK_MODEL: "google/gemini-2.5-pro",
    });

    expect(describeModel(llm("default"))).toEqual({
      provider: "anthropic.messages",
      modelId: "claude-opus-5-5",
    });
    expect(describeModel(llm("playbook")).modelId).toBe("claude-sonnet-5-5");
    expect(describeModel(llm("assistant")).modelId).toBe("claude-opus-5-5");
  });

  it("rejects an unknown LLM_PROVIDER", async () => {
    await expect(loadLlm({ LLM_PROVIDER: "gemini" })).rejects.toThrow(
      'Unsupported LLM_PROVIDER "gemini"',
    );
  });

  it("rejects an OpenRouter-style model ID on the Claude API", async () => {
    await expect(
      loadLlm({
        LLM_PROVIDER: "anthropic",
        ANTHROPIC_ASSISTANT_MODEL: "anthropic/claude-sonnet-4.5",
      }),
    ).rejects.toThrow("ANTHROPIC_ASSISTANT_MODEL");
  });

  it("sends structured output, effort, and refusal fallbacks to the Claude API", async () => {
    const llm = await loadLlm({
      LLM_PROVIDER: "anthropic",
      ANTHROPIC_API_KEY: "test-key",
    });
    const lastRequest = stubAnthropicResponse('{"score":0.5}');

    const result = await generateObject({
      model: llm("playbook"),
      prompt: "Score the document",
      schema: z.object({ score: z.number() }),
      providerOptions: { anthropic: { effort: "low" } },
    });

    const { url, headers, body } = lastRequest();
    expect(result.object).toEqual({ score: 0.5 });
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(headers.get("x-api-key")).toBe("test-key");
    expect(headers.get("anthropic-beta")).toContain(
      "server-side-fallback-2026-07-01",
    );
    expect(body.model).toBe("claude-opus-5-5");
    expect(body.fallbacks).toBe("default");
    expect(body.output_config.effort).toBe("low");
    expect(body.output_config.format.type).toBe("json_schema");
    // Opus 5.5 rejects forced tool use, so structured output must not use it.
    expect(body.tool_choice).toBeUndefined();
    expect(body.thinking).toBeUndefined();
  });

  it("keeps fallbacks when a call adds its own Anthropic options", async () => {
    const llm = await loadLlm({
      LLM_PROVIDER: "anthropic",
      ANTHROPIC_API_KEY: "test-key",
    });
    const lastRequest = stubAnthropicResponse("Done.");

    await generateText({
      model: llm("assistant"),
      prompt: "Edit the document",
      providerOptions: {
        anthropic: {
          thinking: { blockBinding: { prefixMismatchBehavior: "drop_block" } },
        },
      },
    });

    const { headers, body } = lastRequest();
    expect(body.fallbacks).toBe("default");
    expect(body.thinking).toEqual({
      block_binding: { prefix_mismatch_behavior: "drop_block" },
    });
    expect(headers.get("anthropic-beta")).toContain(
      "thinking-binding-controls-2026-08-01",
    );
  });

  it("does not send fallbacks to models that lack server-side fallback", async () => {
    const llm = await loadLlm({
      LLM_PROVIDER: "anthropic",
      ANTHROPIC_API_KEY: "test-key",
      ANTHROPIC_DEFAULT_MODEL: "claude-haiku-4-5",
    });
    const lastRequest = stubAnthropicResponse("Hi.");

    await generateText({ model: llm("default"), prompt: "Hello" });

    const { body } = lastRequest();
    expect(body.model).toBe("claude-haiku-4-5");
    expect(body.fallbacks).toBeUndefined();
  });
});
