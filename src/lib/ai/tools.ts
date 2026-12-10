import { tool, type InferUITools, type ToolSet } from "ai";
import { z } from "zod";
import {
  cancelAppointment,
  createAppointment,
  listMyAppointments,
  rescheduleAppointment,
  searchClinics,
  searchDoctors,
  searchSlots,
  searchSpecialties,
} from "../booking/repository";
import { formatDateTime, toMoscowOffsetIso } from "../format";
import { searchClinicDocs } from "../rag/search";

/**
 * Dates go out as Moscow offset ISO (+03:00), not Z —
 * otherwise the model reads the UTC hour and says «15:00» while the card shows 18:00.
 */
function serializeDates<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, v) => {
      if (v instanceof Date) return toMoscowOffsetIso(v);
      return v;
    }),
  ) as T;
}

function withTimeLabel<T extends { startsAt?: string | Date }>(row: T) {
  if (row.startsAt == null) return row;
  return {
    ...row,
    timeLabel: `${formatDateTime(row.startsAt)} (МСК)`,
  };
}

export const bookingTools = {
  searchSpecialties: tool({
    description: "Поиск медицинских специальностей по названию.",
    inputSchema: z.object({
      query: z.string().optional().describe("Например: терапевт, стоматолог"),
    }),
    execute: async ({ query }) =>
      serializeDates(await searchSpecialties(query)),
  }),

  searchClinics: tool({
    description: "Поиск клиник по названию, району или метро.",
    inputSchema: z.object({
      query: z.string().optional(),
      metro: z.string().optional().describe("Станция метро, например Сокол"),
    }),
    execute: async (input) => serializeDates(await searchClinics(input)),
  }),

  searchDoctors: tool({
    description: "Поиск врачей по специальности, клинике, метро или ФИО.",
    inputSchema: z.object({
      specialty: z.string().optional(),
      clinicId: z.string().optional(),
      metro: z.string().optional(),
      query: z.string().optional(),
    }),
    execute: async (input) => serializeDates(await searchDoctors(input)),
  }),

  searchSlots: tool({
    description:
      "Поиск свободных слотов. Время в ответе — МСК (+03:00). Смотри timeLabel / startsAt, не час из UTC Z. Для «завтра» даты можно не передавать.",
    inputSchema: z.object({
      specialty: z.string().optional(),
      clinicId: z.string().optional(),
      doctorId: z.string().optional(),
      metro: z.string().optional(),
      dateFrom: z
        .string()
        .optional()
        .describe("ISO начала дня по Москве"),
      dateTo: z
        .string()
        .optional()
        .describe("ISO конца дня по Москве; если равно dateFrom — сервер растянет сутки"),
      limit: z.number().int().min(1).max(12).optional(),
    }),
    execute: async (input) => {
      const rows = await searchSlots(input);
      return serializeDates(rows.map(withTimeLabel));
    },
  }),

  createAppointment: tool({
    description:
      "Создать запись. confirmStartsAt = startsAt из searchSlots (с +03:00). Не подменяй время.",
    inputSchema: z.object({
      slotId: z.string().describe("id слота из searchSlots"),
      confirmStartsAt: z
        .string()
        .describe("Тот же startsAt слота (МСК +03:00)."),
    }),
    execute: async ({ slotId, confirmStartsAt }) => {
      const result = await createAppointment(slotId, confirmStartsAt);
      if (result.ok && result.appointment) {
        return serializeDates({
          ...result,
          appointment: withTimeLabel(result.appointment),
        });
      }
      return serializeDates(result);
    },
  }),

  listMyAppointments: tool({
    description: "Список активных записей демо-пациента. Время в МСК.",
    inputSchema: z.object({}),
    execute: async () => {
      const rows = await listMyAppointments();
      return serializeDates(rows.map(withTimeLabel));
    },
  }),

  cancelAppointment: tool({
    description: "Отменить запись и освободить слот.",
    inputSchema: z.object({
      appointmentId: z.string(),
    }),
    execute: async ({ appointmentId }) =>
      serializeDates(await cancelAppointment(appointmentId)),
  }),

  rescheduleAppointment: tool({
    description:
      "Перенести запись на другой свободный слот. confirmStartsAt = startsAt нового слота (МСК).",
    inputSchema: z.object({
      appointmentId: z.string(),
      newSlotId: z.string(),
      confirmStartsAt: z.string().describe("ISO startsAt нового слота (+03:00)"),
    }),
    execute: async (input) => {
      const result = await rescheduleAppointment(input);
      if (result.ok && result.appointment) {
        return serializeDates({
          ...result,
          appointment: withTimeLabel(result.appointment),
        });
      }
      return serializeDates(result);
    },
  }),

  searchClinicDocs: tool({
    description:
      "Поиск по документам клиники: подготовка, отмена, что взять с собой. Возвращает цитаты.",
    inputSchema: z.object({
      query: z.string().describe("Вопрос пользователя своими словами"),
    }),
    execute: async ({ query }) =>
      serializeDates(await searchClinicDocs(query)),
  }),
} satisfies ToolSet;

export type BookingTools = InferUITools<typeof bookingTools>;
