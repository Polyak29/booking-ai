# Booking AI — AI-запись к врачу

Портфолио-продукт для роли **инженер AI-продуктов**: закрытая бизнес-задача (найти врача и записать), а не демо чата. Фронтенд на React/Next.js — способ довести сценарий до пользователя; модель не источник правды по слоту.

Герой экрана — чат: стриминг ответа, остановка генерации, карточки клиник/слотов/записей в треде, короткий RAG с цитатами. Занятость слота проверяется транзакцией в Postgres (локально — PGlite).

## Стек

- Next.js App Router + TypeScript + Tailwind
- [Vercel AI SDK](https://ai-sdk.dev): `streamText`, `useChat`, tools, UI message parts
- OpenAI-compatible провайдер (ключ и `baseURL` в env)
- Drizzle ORM + Postgres (или встроенный PGlite без Docker)
- Лексический RAG по markdown-документам клиники + UI цитат

## Быстрый старт

```bash
cp .env.example .env.local
# заполните LLM_API_KEY (и при необходимости LLM_BASE_URL / LLM_MODEL)
npm install
npm run db:seed
npm run smoke
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

- Health: [http://localhost:3000/api/health](http://localhost:3000/api/health)
- `npm run smoke` — запись, защита от двойного бронирования, RAG-цитаты без LLM

### Провайдер модели из РФ

Не завязывайтесь только на прямой OpenAI. Подойдёт любой OpenAI-compatible endpoint:

```env
LLM_API_KEY=...
LLM_BASE_URL=https://your-compatible-host/v1
LLM_MODEL=gpt-4o-mini
```

### База данных

| Режим | Как |
|--------|-----|
| Локально без Docker | ничего не задавайте — используется PGlite в `.data/pglite` |
| Docker Postgres | `docker compose up -d` и `DATABASE_URL=postgresql://booking:booking@localhost:5432/booking` |
| Neon / Vercel | **обязателен** `DATABASE_URL`: у serverless нет постоянного диска, локальный PGlite там не подходит |

## Сценарии демо (4 минуты)

1. «Найди терапевта завтра у метро Сокол» → стрим → карточки слотов.
2. «Запиши меня на первый слот» → карточка подтверждения (слот в БД).
3. «Покажи мои записи» → «Отмени запись» → слот снова свободен.
4. «Как подготовиться к анализам крови?» → цитата из документа.

Компромисс для собеседования: **модель не источник правды по слоту — транзакция в Postgres**.

## Что вне продукта

- Диагнозы и медсоветы (фиксированный отказ в system prompt)
- Оплата, МИС, SMS, полноценный auth (один демо-пациент)

## Структура

```
src/app/api/chat     — streamText + tools + rate limit
src/components/chat  — useChat, stop, ошибки
src/components/cards — generative UI инструментов
src/lib/booking      — поиск и транзакции записи
src/lib/rag          — лексический поиск + цитаты
src/lib/ai           — model, tools, system prompt, rate limit
content/docs         — документы клиники
```

## Деплой на Vercel

1. Импортируйте этот репозиторий в Vercel (Root Directory не нужен — репозиторий и есть приложение).
2. Env:
   - `DATABASE_URL` — Neon (или другой Postgres). Без него демо на Vercel не заведётся.
   - `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`
3. После деплоя проверьте `/api/health` и четыре сценария выше.
4. В кабинете провайдера модели поставьте потолок расхода (например остаток 400 ₽), чтобы лимит в коде был не единственной защитой.

Ключ модели и строку БД в репозиторий не коммитить (`.env*` в `.gitignore`).

### Лимит демо на публичном URL

На Vercel (`VERCEL=1`) перед вызовом модели:

- не больше **8** запусков чата в час с одного IP;
- не больше **40** запусков в сутки на всё демо (сутки по Москве);
- IP хранится как хеш в таблице `llm_calls`;
- при превышении ответ `429` без вызова модели.

Пороги: `LLM_IP_HOURLY_LIMIT`, `LLM_DAILY_LIMIT`. Локально лимит выключен; включить: `LLM_RATE_LIMIT=1`.

## Решения и компромиссы

1. **Карточки в треде** — пользователь видит слоты как UI, не как JSON tool result.
2. **Демо-пациент** — фокус на AI-интерфейсе, без недели на auth.
3. **Сменный провайдер** — на собеседовании продаётся SDK и UX, не бренд модели.
4. **Лексический RAG первым** — тот же UI цитат; `pgvector` можно добавить позже.
5. **Лимит в Postgres** — публичное демо не должно сжечь ключ модели.

## Буллеты для резюме

- Собрал стриминговый чат записи к врачу на Next.js и Vercel AI SDK: stop, ошибки ключа и обрыва, результат инструментов карточками в треде.
- Восемь инструментов и Postgres: поиск, запись, список, отмена, перенос. Занятость слота — транзакция, время слота сверяется с формулировкой пользователя.
- Лексический RAG по документам клиники с цитатами в UI и запретом диагнозов в system prompt.
- Стек: Next.js, React, TypeScript, Tailwind CSS, Vercel AI SDK, OpenAI-compatible API, Zod, Drizzle ORM, Postgres / PGlite.
