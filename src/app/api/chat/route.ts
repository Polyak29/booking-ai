import {
  convertToModelMessages,
  isStepCount,
  streamText,
  type UIMessage,
} from "ai";
import { getModel, getModelConfigError } from "@/lib/ai/model";
import {
  assertAndConsumeLlmQuota,
  RateLimitError,
} from "@/lib/ai/rate-limit";
import { SYSTEM_PROMPT } from "@/lib/ai/system-prompt";
import { bookingTools, type BookingTools } from "@/lib/ai/tools";
import { getDb } from "@/lib/db";

export const maxDuration = 60;

export type ChatMessage = UIMessage<never, never, BookingTools>;

export async function POST(req: Request) {
  const configError = getModelConfigError();
  if (configError) {
    return new Response(configError, {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  // Ensure DB + seeds are ready before tools / rate limit run.
  const db = await getDb();

  try {
    await assertAndConsumeLlmQuota(db, req);
  } catch (error) {
    if (error instanceof RateLimitError) {
      return Response.json({ error: error.message }, { status: 429 });
    }
    throw error;
  }

  const { messages }: { messages: ChatMessage[] } = await req.json();

  try {
    // ProxyAPI + tools: каждый step = новый round-trip. 3 шага обычно хватает.
    const timeoutSignal = AbortSignal.timeout(45_000);
    const abortSignal = AbortSignal.any([req.signal, timeoutSignal]);
    const startedAt = Date.now();

    const result = streamText({
      model: getModel(),
      system: SYSTEM_PROMPT,
      messages: await convertToModelMessages(messages),
      tools: bookingTools,
      stopWhen: isStepCount(3),
      abortSignal,
      onStepFinish: ({ toolCalls }) => {
        console.info("[chat] step", {
          ms: Date.now() - startedAt,
          tools: toolCalls.map((t) => t.toolName),
        });
      },
      onError: ({ error }) => {
        console.error("[chat] stream error", error);
      },
      onFinish: () => {
        console.info("[chat] done", { ms: Date.now() - startedAt });
      },
    });

    return result.toUIMessageStreamResponse({
      onError: (error) => {
        const message =
          error instanceof Error ? error.message : "Ошибка стриминга ответа";
        if (/api key|unauthorized|401|403/i.test(message)) {
          return "Ошибка ключа модели. Проверьте LLM_API_KEY и LLM_BASE_URL.";
        }
        if (/model not supported|not supported/i.test(message)) {
          return "Модель не поддерживается провайдером. Проверьте LLM_MODEL и LLM_BASE_URL (для ProxyAPI: https://api.proxyapi.ru/v1 и openai/gpt-4o-mini).";
        }
        if (/timeout|aborted|abort|cancel/i.test(message)) {
          return "Запрос слишком долгий или остановлен. Повторите короче: «слоты терапевта у метро Сокол».";
        }
        return message;
      },
    });
  } catch (error) {
    console.error("[chat] fatal", error);
    const message =
      error instanceof Error ? error.message : "Не удалось запустить чат";
    return Response.json({ error: message }, { status: 500 });
  }
}
