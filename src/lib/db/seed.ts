import { addMinutes } from "date-fns";
import { and, count, eq, notInArray } from "drizzle-orm";
import fs from "node:fs";
import path from "node:path";
import { DEMO_PATIENT } from "../constants";
import type { Db } from "./index";
import {
  appointments,
  clinics,
  documentChunks,
  documents,
  doctors,
  patients,
  slots,
  specialties,
} from "./schema";

const DOCTOR_IDS = [
  "doc-ivanova",
  "doc-smirnov",
  "doc-petrova",
  "doc-kozlov",
  "doc-orlov",
  "doc-volkov",
] as const;

/** Always keep free slots for today..+N days from "now". */
const SLOT_DAYS_AHEAD = 5;

function chunkText(text: string, size = 420): string[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    if ((current + "\n\n" + paragraph).trim().length > size && current) {
      chunks.push(current.trim());
      current = paragraph;
    } else {
      current = current ? `${current}\n\n${paragraph}` : paragraph;
    }
  }

  if (current.trim()) chunks.push(current.trim());
  return chunks.length ? chunks : [text.trim()];
}

/** Moscow calendar day — Vercel host TZ is UTC. */
function moscowYmd(d: Date): { year: string; month: string; day: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  return {
    year: parts.find((p) => p.type === "year")!.value,
    month: parts.find((p) => p.type === "month")!.value,
    day: parts.find((p) => p.type === "day")!.value,
  };
}

function startOfMoscowDay(d: Date): Date {
  const { year, month, day } = moscowYmd(d);
  return new Date(`${year}-${month}-${day}T00:00:00+03:00`);
}

function buildSlotTimes(dayOffset: number): Date[] {
  const dayStart = startOfMoscowDay(new Date());
  // Moscow has no DST; +24h is a safe calendar step.
  const day = new Date(dayStart.getTime() + dayOffset * 24 * 60 * 60 * 1000);
  const { year, month, day: d } = moscowYmd(day);
  const hours = [9, 10, 11, 12, 13, 14, 15, 16, 17];
  return hours.map(
    (h) =>
      new Date(
        `${year}-${month}-${d}T${String(h).padStart(2, "0")}:00:00+03:00`,
      ),
  );
}

function buildSlotRows(fromDay = 0, days = SLOT_DAYS_AHEAD) {
  const slotRows = [];
  for (const doctorId of DOCTOR_IDS) {
    for (let day = fromDay; day < days; day += 1) {
      for (const startsAt of buildSlotTimes(day)) {
        // Skip past times today so demos always see bookable slots.
        if (startsAt.getTime() <= Date.now()) continue;
        slotRows.push({
          id: `slot-${doctorId}-${startsAt.toISOString()}`,
          doctorId,
          startsAt,
          endsAt: addMinutes(startsAt, 30),
          isBooked: false,
        });
      }
    }
  }
  return slotRows;
}

/**
 * Rebuild free slots in Moscow wall time.
 * Drops unbooked rows that no appointment references (cancelled appts still hold slot_id FK).
 * Booked slots stay.
 */
export async function ensureFutureSlots(db: Db) {
  const referenced = await db
    .select({ slotId: appointments.slotId })
    .from(appointments);
  const referencedIds = referenced.map((r) => r.slotId);

  if (referencedIds.length > 0) {
    await db
      .delete(slots)
      .where(
        and(eq(slots.isBooked, false), notInArray(slots.id, referencedIds)),
      );
  } else {
    await db.delete(slots).where(eq(slots.isBooked, false));
  }

  const slotRows = buildSlotRows(0, SLOT_DAYS_AHEAD);
  if (!slotRows.length) return;

  await db.insert(slots).values(slotRows).onConflictDoNothing();
}

export async function seedIfEmpty(db: Db) {
  const [{ value }] = await db.select({ value: count() }).from(specialties);
  if (value > 0) return;

  await db.insert(specialties).values([
    { id: "spec-therapy", name: "Терапевт", slug: "therapist" },
    { id: "spec-dent", name: "Стоматолог", slug: "dentist" },
    { id: "spec-pedia", name: "Педиатр", slug: "pediatrician" },
    { id: "spec-neuro", name: "Невролог", slug: "neurologist" },
    { id: "spec-cardio", name: "Кардиолог", slug: "cardiologist" },
  ]);

  await db.insert(clinics).values([
    {
      id: "clinic-sever",
      name: "Клиника «Север»",
      address: "ул. Лесная, 12",
      metro: "Сокол",
      district: "САО",
    },
    {
      id: "clinic-centr",
      name: "Медцентр «Центр»",
      address: "ул. Тверская, 8",
      metro: "Тверская",
      district: "ЦАО",
    },
    {
      id: "clinic-reka",
      name: "Клиника «Река»",
      address: "наб. Пресненская, 4",
      metro: "Деловой центр",
      district: "ЦАО",
    },
  ]);

  await db.insert(doctors).values([
    {
      id: "doc-ivanova",
      fullName: "Иванова Мария Петровна",
      specialtyId: "spec-therapy",
      clinicId: "clinic-sever",
      experienceYears: 12,
      bio: "Терапевт, ведёт первичный приём взрослых.",
    },
    {
      id: "doc-smirnov",
      fullName: "Смирнов Алексей Игоревич",
      specialtyId: "spec-therapy",
      clinicId: "clinic-centr",
      experienceYears: 8,
      bio: "Терапевт, удобно после работы — вечерние слоты.",
    },
    {
      id: "doc-petrova",
      fullName: "Петрова Елена Сергеевна",
      specialtyId: "spec-dent",
      clinicId: "clinic-centr",
      experienceYears: 10,
      bio: "Стоматолог-терапевт.",
    },
    {
      id: "doc-kozlov",
      fullName: "Козлов Дмитрий Андреевич",
      specialtyId: "spec-pedia",
      clinicId: "clinic-reka",
      experienceYears: 9,
      bio: "Педиатр, приём детей от 0 до 17 лет.",
    },
    {
      id: "doc-orlov",
      fullName: "Орлова Наталья Викторовна",
      specialtyId: "spec-neuro",
      clinicId: "clinic-sever",
      experienceYears: 15,
      bio: "Невролог, головные боли и спина — только по записи, без советов в чате.",
    },
    {
      id: "doc-volkov",
      fullName: "Волков Игорь Николаевич",
      specialtyId: "spec-cardio",
      clinicId: "clinic-reka",
      experienceYears: 18,
      bio: "Кардиолог, ЭКГ по направлению терапевта.",
    },
  ]);

  await db.insert(patients).values([DEMO_PATIENT]);

  const slotRows = buildSlotRows(0, SLOT_DAYS_AHEAD);
  if (slotRows.length) {
    await db.insert(slots).values(slotRows);
  }

  const docsDir = path.join(process.cwd(), "content", "docs");
  const files = fs.readdirSync(docsDir).filter((f) => f.endsWith(".md"));

  for (const file of files) {
    const sourcePath = path.join(docsDir, file);
    const raw = fs.readFileSync(sourcePath, "utf8");
    const titleMatch = raw.match(/^#\s+(.+)$/m);
    const title = titleMatch?.[1]?.trim() ?? file;
    const docId = `doc-${file.replace(/\.md$/, "")}`;
    const clinicId =
      file.includes("stomatologiya") || file.includes("terapevt")
        ? "clinic-centr"
        : file.includes("detskij")
          ? "clinic-reka"
          : "clinic-sever";

    await db.insert(documents).values({
      id: docId,
      clinicId,
      title,
      sourcePath: `content/docs/${file}`,
    });

    const chunks = chunkText(raw.replace(/^#\s+.+\n+/, ""));
    await db.insert(documentChunks).values(
      chunks.map((content, chunkIndex) => ({
        id: `${docId}-chunk-${chunkIndex}`,
        documentId: docId,
        chunkIndex,
        content,
      })),
    );
  }

}
