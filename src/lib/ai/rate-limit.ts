import { createHash, randomUUID } from "node:crypto";
import { and, count, eq, gte } from "drizzle-orm";
import type { Db } from "../db";
import { llmCalls } from "../db/schema";

const DEFAULT_IP_HOURLY = 8;
const DEFAULT_DAILY = 40;

export class RateLimitError extends Error {
  readonly status = 429;

  constructor(message: string) {
    super(message);
    this.name = "RateLimitError";
  }
}

function parseLimit(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

/** On Vercel by default. Locally off unless LLM_RATE_LIMIT=1. */
export function isRateLimitEnabled(): boolean {
  if (process.env.LLM_RATE_LIMIT === "0") return false;
  if (process.env.LLM_RATE_LIMIT === "1") return true;
  return process.env.VERCEL === "1";
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex");
}

/** Start of current calendar day in Europe/Moscow, as UTC Date. */
function moscowDayStartUtc(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  // Moscow is UTC+3 year-round (no DST).
  return new Date(`${year}-${month}-${day}T00:00:00+03:00`);
}

/**
 * Counts existing usage, then inserts a row before the model runs
 * so parallel requests still share the same budget.
 */
export async function assertAndConsumeLlmQuota(
  db: Db,
  req: Request,
): Promise<void> {
  if (!isRateLimitEnabled()) return;

  const ipHourly = parseLimit(
    process.env.LLM_IP_HOURLY_LIMIT,
    DEFAULT_IP_HOURLY,
  );
  const daily = parseLimit(process.env.LLM_DAILY_LIMIT, DEFAULT_DAILY);
  const ipHash = hashIp(getClientIp(req));
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const dayStart = moscowDayStartUtc();

  const [ipRow] = await db
    .select({ value: count() })
    .from(llmCalls)
    .where(and(eq(llmCalls.ipHash, ipHash), gte(llmCalls.createdAt, hourAgo)));

  if ((ipRow?.value ?? 0) >= ipHourly) {
    throw new RateLimitError(
      `Лимит демо: не больше ${ipHourly} сообщений в час с одного адреса. Зайдите позже или откройте проект локально.`,
    );
  }

  const [dayRow] = await db
    .select({ value: count() })
    .from(llmCalls)
    .where(gte(llmCalls.createdAt, dayStart));

  if ((dayRow?.value ?? 0) >= daily) {
    throw new RateLimitError(
      `Демо на сегодня закончилось (${daily} запусков чата). Завтра по Москве лимит обнулится.`,
    );
  }

  await db.insert(llmCalls).values({
    id: randomUUID(),
    ipHash,
    createdAt: new Date(),
  });
}
