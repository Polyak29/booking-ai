"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  type UIMessage,
} from "ai";
import { useMemo, useState } from "react";
import type { BookingTools } from "@/lib/ai/tools";
import { DEMO_PATIENT } from "@/lib/constants";
import { MessageParts } from "./message-parts";

type BookingMessage = UIMessage<never, never, BookingTools>;

const SUGGESTIONS = [
  "Найди терапевта завтра у метро Сокол",
  "Покажи мои записи",
  "Как подготовиться к анализам крови?",
  "Что взять с собой на приём?",
];

export function ChatPanel() {
  const [input, setInput] = useState("");
  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat" }),
    [],
  );

  const { messages, sendMessage, status, stop, error, clearError } =
    useChat<BookingMessage>({
      transport,
      onError: (err) => {
        console.error("[chat]", err.message);
      },
    });

  const errorText = (() => {
    if (!error?.message) return null;
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      return parsed.error ?? error.message;
    } catch {
      if (/failed to fetch|networkerror|load failed/i.test(error.message)) {
        return "Сервер не ответил (часто 500 на Vercel или обрыв сети). Обновите страницу через минуту — это не обязательно лимит демо.";
      }
      return error.message;
    }
  })();

  const busy = status === "submitted" || status === "streaming";

  async function onSubmit(text: string) {
    const value = text.trim();
    if (!value || busy) return;
    clearError();
    setInput("");
    await sendMessage({ text: value });
  }

  return (
    <div className="flex h-[calc(100vh-2rem)] max-h-[900px] flex-col overflow-hidden rounded-3xl border border-zinc-200 bg-zinc-50/80 shadow-xl dark:border-zinc-800 dark:bg-zinc-950/60">
      <header className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              AI-запись к врачу
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Стриминг · карточки инструментов · Postgres · RAG-цитаты
            </p>
          </div>
          <div className="rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-800 dark:bg-sky-950 dark:text-sky-200">
            {DEMO_PATIENT.fullName}
          </div>
        </div>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-300 p-4 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
            <p className="font-medium text-zinc-800 dark:text-zinc-100">
              Начните с запроса записи или правил клиники.
            </p>
            <p className="mt-2">
              Диагнозы и разбор симптомов ассистент отклоняет — только запись и
              документы.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => onSubmit(suggestion)}
                  className="rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-left text-xs text-zinc-700 transition hover:border-sky-400 hover:text-sky-700 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 ${
                message.role === "user"
                  ? "bg-sky-600 text-white"
                  : "bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-50 dark:ring-zinc-700"
              }`}
            >
              {message.role === "user" ? (
                <div className="whitespace-pre-wrap text-[15px]">
                  {message.parts
                    .filter((part) => part.type === "text")
                    .map((part) => (part.type === "text" ? part.text : ""))
                    .join("")}
                </div>
              ) : (
                <MessageParts message={message} />
              )}
            </div>
          </div>
        ))}

        {busy && (
          <div className="text-sm text-zinc-500">
            {status === "submitted" ? "Думаю…" : "Печатаю ответ…"}
          </div>
        )}
      </div>

      {errorText && (
        <div className="mx-4 mb-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-100">
          {errorText}
          <button
            type="button"
            className="ml-2 underline"
            onClick={() => clearError()}
          >
            скрыть
          </button>
        </div>
      )}

      <form
        className="border-t border-zinc-200 p-3 dark:border-zinc-800"
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit(input);
        }}
      >
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            disabled={busy}
            placeholder="Например: терапевт завтра у метро Сокол"
            className="flex-1 rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-sm outline-none ring-sky-400 placeholder:text-zinc-400 focus:ring-2 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900"
          />
          {busy ? (
            <button
              type="button"
              onClick={() => stop()}
              className="rounded-2xl bg-zinc-800 px-4 py-3 text-sm font-medium text-white dark:bg-zinc-200 dark:text-zinc-900"
            >
              Стоп
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="rounded-2xl bg-sky-600 px-4 py-3 text-sm font-medium text-white disabled:opacity-40"
            >
              Отправить
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
