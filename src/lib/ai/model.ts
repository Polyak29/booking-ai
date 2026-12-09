import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

/**
 * Provider is swappable via env. Interview pitch: SDK + UI matter more than brand.
 * Works with OpenAI, OpenRouter, or any OpenAI-compatible endpoint reachable from RF.
 */
export function getModel() {
  const apiKey = process.env.LLM_API_KEY;
  const baseURL = process.env.LLM_BASE_URL ?? "https://api.openai.com/v1";
  const modelId = process.env.LLM_MODEL ?? "gpt-4o-mini";

  if (!apiKey) {
    throw new Error(
      "LLM_API_KEY is missing. Copy .env.example to .env.local and set a key.",
    );
  }

  const provider = createOpenAICompatible({
    name: process.env.LLM_PROVIDER_NAME ?? "openai-compatible",
    apiKey,
    baseURL,
  });

  return provider.chatModel(modelId);
}

export function getModelConfigError(): string | null {
  if (!process.env.LLM_API_KEY) {
    return "Не задан LLM_API_KEY. Скопируйте .env.example → .env.local и укажите ключ.";
  }
  return null;
}
