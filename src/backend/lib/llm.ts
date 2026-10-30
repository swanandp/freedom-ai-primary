import {
  defaultSettingsMiddleware,
  wrapLanguageModel,
  type LanguageModel,
} from "ai";
import { env } from "@backend/lib/env";
import { anthropic } from "@backend/lib/anthropic";
import { openrouter } from "@backend/lib/openrouter";

/**
 * LLM_PROVIDER picks where every model call goes:
 * - "openrouter" (default): OpenRouter, configured by OPENROUTER_* vars.
 * - "anthropic": the Claude API directly, configured by ANTHROPIC_* vars.
 *
 * Model IDs are provider-specific ("anthropic/claude-sonnet-4.5" on OpenRouter,
 * "claude-opus-5-5" on the Claude API), so each provider reads its own model
 * variables and a deployment can keep both sets and flip only LLM_PROVIDER.
 */
const PROVIDERS = ["openrouter", "anthropic"] as const;
type LLMProvider = (typeof PROVIDERS)[number];

/** The feature a model call serves; each can use a different model. */
type ModelRole = "default" | "playbook" | "assistant";

const MODELS: Record<
  LLMProvider,
  Record<ModelRole, { envVar: string; fallback: string }>
> = {
  openrouter: {
    default: {
      envVar: "OPENROUTER_MODEL",
      fallback: "deepseek/deepseek-r1-0528:free",
    },
    playbook: { envVar: "PLAYBOOK_MODEL", fallback: "google/gemini-2.5-pro" },
    assistant: {
      envVar: "ASSISTANT_MODEL",
      fallback: "anthropic/claude-sonnet-4.5",
    },
  },
  anthropic: {
    default: { envVar: "ANTHROPIC_DEFAULT_MODEL", fallback: "claude-opus-5-5" },
    playbook: {
      envVar: "ANTHROPIC_PLAYBOOK_MODEL",
      fallback: "claude-opus-5-5",
    },
    assistant: {
      envVar: "ANTHROPIC_ASSISTANT_MODEL",
      fallback: "claude-opus-5-5",
    },
  },
};

// Models that accept `fallbacks: "default"`: when a safety classifier declines
// a request, the API retries it on a recommended model instead of failing.
const SERVER_FALLBACK_MODELS = /claude-(opus-5|sonnet-5-5|fable-5-1)/;

const parseProvider = (value: string | undefined): LLMProvider => {
  const provider = (value || "openrouter").trim().toLowerCase();
  if (!PROVIDERS.includes(provider as LLMProvider)) {
    throw new Error(
      `Unsupported LLM_PROVIDER "${value}". Expected one of: ${PROVIDERS.join(", ")}.`,
    );
  }
  return provider as LLMProvider;
};

const resolveModelId = (provider: LLMProvider, role: ModelRole): string => {
  const { envVar, fallback } = MODELS[provider][role];
  const modelId = env[envVar] || fallback;
  if (provider === "anthropic" && modelId.includes("/")) {
    throw new Error(
      `${envVar}="${modelId}" looks like an OpenRouter model ID. LLM_PROVIDER=anthropic needs a Claude API model ID such as "claude-opus-5-5".`,
    );
  }
  return modelId;
};

const provider = parseProvider(env.LLM_PROVIDER);

const modelIds: Record<ModelRole, string> = {
  default: resolveModelId(provider, "default"),
  playbook: resolveModelId(provider, "playbook"),
  assistant: resolveModelId(provider, "assistant"),
};

console.log(`LLM provider: ${provider}`, modelIds);

const anthropicModel = (modelId: string): LanguageModel => {
  if (!SERVER_FALLBACK_MODELS.test(modelId)) {
    return anthropic(modelId);
  }
  return wrapLanguageModel({
    model: anthropic(modelId),
    middleware: defaultSettingsMiddleware({
      settings: {
        providerOptions: { anthropic: { fallbacks: "default" } },
      },
    }),
  });
};

/** Returns the configured model for a feature on the active provider. */
export const llm = (role: ModelRole): LanguageModel => {
  const modelId = modelIds[role];
  return provider === "anthropic"
    ? anthropicModel(modelId)
    : openrouter.chat(modelId);
};
