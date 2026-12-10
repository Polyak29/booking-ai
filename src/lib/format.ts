/** Single clock for the clinic demo: Europe/Moscow everywhere (seed, API, tools, UI). */

export const CLINIC_TZ = "Europe/Moscow";
/** Moscow has no DST; wall offset is always +03:00. */
export const CLINIC_OFFSET = "+03:00";

function asDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date: ${value}`);
  }
  return parsed;
}

function moscowParts(value: string | Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(asDate(value));

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

export function moscowYmd(value: string | Date = new Date()) {
  const { year, month, day } = moscowParts(value);
  return { year, month, day };
}

export function startOfMoscowDay(value: string | Date = new Date()): Date {
  const { year, month, day } = moscowYmd(value);
  return new Date(`${year}-${month}-${day}T00:00:00${CLINIC_OFFSET}`);
}

export function endOfMoscowDay(value: string | Date = new Date()): Date {
  const { year, month, day } = moscowYmd(value);
  return new Date(`${year}-${month}-${day}T23:59:59.999${CLINIC_OFFSET}`);
}

/** UI label — always Moscow, never host/browser TZ. */
export function formatDateTime(value: string | Date) {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: CLINIC_TZ,
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(asDate(value));
}

export function formatTime(value: string | Date) {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: CLINIC_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(asDate(value));
}

/** Same instant as UI, but as ISO with explicit +03:00 (never Z). */
export function toMoscowOffsetIso(value: string | Date): string {
  const p = moscowParts(value);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${CLINIC_OFFSET}`;
}

/** Label shared by tools (model) and cards (UI). */
export function timeLabel(value: string | Date): string {
  return `${formatDateTime(value)} МСК`;
}

/**
 * Slot ids embed Moscow wall clock, never `...T15:00:00.000Z`.
 * Example: slot-doc-ivanova-2026-12-10T18-00-00
 */
export function makeSlotId(doctorId: string, startsAt: string | Date): string {
  const moscow = toMoscowOffsetIso(startsAt);
  const stamp = moscow.replace(/\+03:00$/, "").replace(/:/g, "-");
  return `slot-${doctorId}-${stamp}`;
}

/** Normalize row times for tools + UI: one shape, one timezone. */
export function presentTimes<
  T extends { startsAt?: string | Date; endsAt?: string | Date },
>(
  row: T,
): T & { startsAt: string; endsAt?: string; timeLabel: string } {
  if (row.startsAt == null) {
    throw new Error("presentTimes requires startsAt");
  }
  return {
    ...row,
    startsAt: toMoscowOffsetIso(row.startsAt),
    endsAt:
      row.endsAt != null ? toMoscowOffsetIso(row.endsAt) : (row.endsAt as string | undefined),
    timeLabel: timeLabel(row.startsAt),
  };
}
