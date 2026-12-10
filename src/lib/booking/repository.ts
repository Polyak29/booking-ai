import {
  and,
  asc,
  eq,
  gte,
  ilike,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { DEMO_PATIENT_ID } from "../constants";
import { getDb, type Db } from "../db";
import {
  appointments,
  clinics,
  doctors,
  slots,
  specialties,
} from "../db/schema";

function newId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

const MOSCOW_TZ = "Europe/Moscow";

function moscowYmd(d: Date): { year: string; month: string; day: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: MOSCOW_TZ,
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

/** Clinic demo is Moscow; Vercel runs UTC — never use host-local startOfDay. */
function startOfMoscowDay(d: Date): Date {
  const { year, month, day } = moscowYmd(d);
  return new Date(`${year}-${month}-${day}T00:00:00+03:00`);
}

function endOfMoscowDay(d: Date): Date {
  const { year, month, day } = moscowYmd(d);
  return new Date(`${year}-${month}-${day}T23:59:59.999+03:00`);
}

/**
 * LLM often passes same midnight for "завтра". Expand to a full Moscow calendar day.
 * Host TZ on Vercel is UTC — date-fns startOfDay would shift "завтра" and return empty.
 */
function normalizeSlotRange(dateFrom?: string, dateTo?: string) {
  if (!dateFrom && !dateTo) return {};

  const fromRaw = dateFrom ? new Date(dateFrom) : undefined;
  const toRaw = dateTo ? new Date(dateTo) : undefined;

  let from = fromRaw && !Number.isNaN(fromRaw.getTime()) ? fromRaw : undefined;
  let to = toRaw && !Number.isNaN(toRaw.getTime()) ? toRaw : undefined;

  if (from && to && to.getTime() <= from.getTime()) {
    from = startOfMoscowDay(from);
    to = endOfMoscowDay(from);
  } else {
    if (from) from = startOfMoscowDay(from);
    if (to) to = endOfMoscowDay(to);
  }

  return { from, to };
}

function pushFilter(filters: SQL[], condition: SQL | undefined) {
  if (condition) filters.push(condition);
}

async function withTransaction<T>(
  fn: (tx: Db) => Promise<T>,
): Promise<T> {
  const db = await getDb();
  // Union of PGlite | postgres-js breaks transaction overloads; runtime API matches.
  return (
    db as unknown as {
      transaction: (callback: (tx: Db) => Promise<T>) => Promise<T>;
    }
  ).transaction(fn);
}

export async function searchSpecialties(query?: string) {
  const db = await getDb();
  if (!query?.trim()) {
    return db.select().from(specialties).orderBy(asc(specialties.name));
  }
  const q = `%${query.trim()}%`;
  return db
    .select()
    .from(specialties)
    .where(or(ilike(specialties.name, q), ilike(specialties.slug, q)))
    .orderBy(asc(specialties.name));
}

export async function searchClinics(params: {
  query?: string;
  metro?: string;
}) {
  const db = await getDb();
  const filters: SQL[] = [];
  if (params.query?.trim()) {
    const q = `%${params.query.trim()}%`;
    pushFilter(
      filters,
      or(
        ilike(clinics.name, q),
        ilike(clinics.address, q),
        ilike(clinics.district, q),
        ilike(clinics.metro, q),
      ),
    );
  }
  if (params.metro?.trim()) {
    filters.push(ilike(clinics.metro, `%${params.metro.trim()}%`));
  }

  return db
    .select()
    .from(clinics)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(asc(clinics.name));
}

export async function searchDoctors(params: {
  specialty?: string;
  clinicId?: string;
  metro?: string;
  query?: string;
}) {
  const db = await getDb();
  const filters: SQL[] = [];

  if (params.specialty?.trim()) {
    const q = `%${params.specialty.trim()}%`;
    pushFilter(
      filters,
      or(ilike(specialties.name, q), ilike(specialties.slug, q)),
    );
  }
  if (params.clinicId) filters.push(eq(doctors.clinicId, params.clinicId));
  if (params.metro?.trim()) {
    filters.push(ilike(clinics.metro, `%${params.metro.trim()}%`));
  }
  if (params.query?.trim()) {
    filters.push(ilike(doctors.fullName, `%${params.query.trim()}%`));
  }

  return db
    .select({
      id: doctors.id,
      fullName: doctors.fullName,
      experienceYears: doctors.experienceYears,
      bio: doctors.bio,
      specialtyId: specialties.id,
      specialtyName: specialties.name,
      clinicId: clinics.id,
      clinicName: clinics.name,
      metro: clinics.metro,
      address: clinics.address,
    })
    .from(doctors)
    .innerJoin(specialties, eq(doctors.specialtyId, specialties.id))
    .innerJoin(clinics, eq(doctors.clinicId, clinics.id))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(asc(doctors.fullName))
    .limit(12);
}

export async function searchSlots(params: {
  specialty?: string;
  clinicId?: string;
  doctorId?: string;
  metro?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
}) {
  const db = await getDb();
  const filters: SQL[] = [
    eq(slots.isBooked, false),
    gte(slots.startsAt, new Date()),
  ];

  if (params.doctorId) filters.push(eq(slots.doctorId, params.doctorId));
  if (params.clinicId) filters.push(eq(doctors.clinicId, params.clinicId));
  if (params.specialty?.trim()) {
    const q = `%${params.specialty.trim()}%`;
    pushFilter(
      filters,
      or(ilike(specialties.name, q), ilike(specialties.slug, q)),
    );
  }
  if (params.metro?.trim()) {
    filters.push(ilike(clinics.metro, `%${params.metro.trim()}%`));
  }
  const { from, to } = normalizeSlotRange(params.dateFrom, params.dateTo);
  if (from) filters.push(gte(slots.startsAt, from));
  if (to) filters.push(lte(slots.startsAt, to));

  return db
    .select({
      id: slots.id,
      startsAt: slots.startsAt,
      endsAt: slots.endsAt,
      doctorId: doctors.id,
      doctorName: doctors.fullName,
      specialtyName: specialties.name,
      clinicId: clinics.id,
      clinicName: clinics.name,
      metro: clinics.metro,
      address: clinics.address,
    })
    .from(slots)
    .innerJoin(doctors, eq(slots.doctorId, doctors.id))
    .innerJoin(specialties, eq(doctors.specialtyId, specialties.id))
    .innerJoin(clinics, eq(doctors.clinicId, clinics.id))
    .where(and(...filters))
    .orderBy(asc(slots.startsAt))
    .limit(params.limit ?? 8);
}

function sameInstant(a: Date, b: Date) {
  return Math.abs(a.getTime() - b.getTime()) < 60_000;
}

/**
 * Book by slotId, but require confirmStartsAt so the model cannot
 * silently pick another time from the list (classic LLM tool mistake).
 */
export async function createAppointment(
  slotId: string,
  confirmStartsAt?: string,
) {
  return withTransaction(async (tx) => {
    const [slot] = await tx
      .select()
      .from(slots)
      .where(eq(slots.id, slotId))
      .limit(1);

    if (!slot) {
      return { ok: false as const, error: "Слот не найден." };
    }

    if (confirmStartsAt) {
      const wanted = new Date(confirmStartsAt);
      if (Number.isNaN(wanted.getTime()) || !sameInstant(slot.startsAt, wanted)) {
        return {
          ok: false as const,
          error: `Время не совпало: вы просили ${confirmStartsAt}, а slotId ведёт на ${slot.startsAt.toISOString()}. Выберите слот заново — не подменяйте время.`,
          requestedStartsAt: confirmStartsAt,
          slotStartsAt: slot.startsAt,
        };
      }
    }

    if (slot.isBooked) {
      return {
        ok: false as const,
        error: "Слот уже занят. Выберите другое время — источник правды база, не модель.",
      };
    }

    const locked = await tx
      .update(slots)
      .set({ isBooked: true })
      .where(and(eq(slots.id, slotId), eq(slots.isBooked, false)))
      .returning();

    if (!locked.length) {
      return {
        ok: false as const,
        error: "Не удалось занять слот. Попробуйте другой.",
      };
    }

    const appointmentId = newId("appt");
    await tx.insert(appointments).values({
      id: appointmentId,
      patientId: DEMO_PATIENT_ID,
      slotId,
      status: "confirmed",
    });

    const [details] = await tx
      .select({
        appointmentId: appointments.id,
        status: appointments.status,
        slotId: slots.id,
        startsAt: slots.startsAt,
        endsAt: slots.endsAt,
        doctorName: doctors.fullName,
        specialtyName: specialties.name,
        clinicName: clinics.name,
        metro: clinics.metro,
        address: clinics.address,
      })
      .from(appointments)
      .innerJoin(slots, eq(appointments.slotId, slots.id))
      .innerJoin(doctors, eq(slots.doctorId, doctors.id))
      .innerJoin(specialties, eq(doctors.specialtyId, specialties.id))
      .innerJoin(clinics, eq(doctors.clinicId, clinics.id))
      .where(eq(appointments.id, appointmentId))
      .limit(1);

    return { ok: true as const, appointment: details };
  });
}

export async function listMyAppointments() {
  const db = await getDb();
  return db
    .select({
      appointmentId: appointments.id,
      status: appointments.status,
      slotId: slots.id,
      startsAt: slots.startsAt,
      endsAt: slots.endsAt,
      doctorName: doctors.fullName,
      specialtyName: specialties.name,
      clinicName: clinics.name,
      metro: clinics.metro,
      address: clinics.address,
    })
    .from(appointments)
    .innerJoin(slots, eq(appointments.slotId, slots.id))
    .innerJoin(doctors, eq(slots.doctorId, doctors.id))
    .innerJoin(specialties, eq(doctors.specialtyId, specialties.id))
    .innerJoin(clinics, eq(doctors.clinicId, clinics.id))
    .where(
      and(
        eq(appointments.patientId, DEMO_PATIENT_ID),
        eq(appointments.status, "confirmed"),
      ),
    )
    .orderBy(asc(slots.startsAt));
}

export async function cancelAppointment(appointmentId: string) {
  return withTransaction(async (tx) => {
    const [appt] = await tx
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.id, appointmentId),
          eq(appointments.patientId, DEMO_PATIENT_ID),
        ),
      )
      .limit(1);

    if (!appt) {
      return { ok: false as const, error: "Запись не найдена." };
    }
    if (appt.status !== "confirmed") {
      return { ok: false as const, error: "Запись уже не активна." };
    }

    await tx
      .update(appointments)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(appointments.id, appointmentId));

    await tx
      .update(slots)
      .set({ isBooked: false })
      .where(eq(slots.id, appt.slotId));

    return {
      ok: true as const,
      appointmentId,
      message: "Запись отменена, слот снова свободен.",
    };
  });
}

export async function rescheduleAppointment(params: {
  appointmentId: string;
  newSlotId: string;
  confirmStartsAt?: string;
}) {
  return withTransaction(async (tx) => {
    const [appt] = await tx
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.id, params.appointmentId),
          eq(appointments.patientId, DEMO_PATIENT_ID),
          eq(appointments.status, "confirmed"),
        ),
      )
      .limit(1);

    if (!appt) {
      return { ok: false as const, error: "Активная запись не найдена." };
    }

    const [newSlot] = await tx
      .select()
      .from(slots)
      .where(eq(slots.id, params.newSlotId))
      .limit(1);

    if (!newSlot) {
      return { ok: false as const, error: "Новый слот не найден." };
    }

    if (params.confirmStartsAt) {
      const wanted = new Date(params.confirmStartsAt);
      if (
        Number.isNaN(wanted.getTime()) ||
        !sameInstant(newSlot.startsAt, wanted)
      ) {
        return {
          ok: false as const,
          error: `Время переноса не совпало: просили ${params.confirmStartsAt}, слот ${newSlot.startsAt.toISOString()}.`,
        };
      }
    }

    if (newSlot.isBooked) {
      return { ok: false as const, error: "Новый слот уже занят." };
    }

    await tx
      .update(slots)
      .set({ isBooked: false })
      .where(eq(slots.id, appt.slotId));

    const updated = await tx
      .update(slots)
      .set({ isBooked: true })
      .where(and(eq(slots.id, params.newSlotId), eq(slots.isBooked, false)))
      .returning();

    if (!updated.length) {
      // rollback old slot availability
      await tx
        .update(slots)
        .set({ isBooked: true })
        .where(eq(slots.id, appt.slotId));
      return { ok: false as const, error: "Не удалось занять новый слот." };
    }

    await tx
      .update(appointments)
      .set({
        slotId: params.newSlotId,
        updatedAt: new Date(),
      })
      .where(eq(appointments.id, params.appointmentId));

    const [details] = await tx
      .select({
        appointmentId: appointments.id,
        status: appointments.status,
        slotId: slots.id,
        startsAt: slots.startsAt,
        endsAt: slots.endsAt,
        doctorName: doctors.fullName,
        specialtyName: specialties.name,
        clinicName: clinics.name,
        metro: clinics.metro,
        address: clinics.address,
      })
      .from(appointments)
      .innerJoin(slots, eq(appointments.slotId, slots.id))
      .innerJoin(doctors, eq(slots.doctorId, doctors.id))
      .innerJoin(specialties, eq(doctors.specialtyId, specialties.id))
      .innerJoin(clinics, eq(doctors.clinicId, clinics.id))
      .where(eq(appointments.id, params.appointmentId))
      .limit(1);

    return { ok: true as const, appointment: details };
  });
}

/** Health ping for README / smoke. */
export async function countOpenSlots() {
  const db = await getDb();
  const [row] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(slots)
    .where(eq(slots.isBooked, false));
  return row?.value ?? 0;
}
