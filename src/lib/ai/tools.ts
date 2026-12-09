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
import { searchClinicDocs } from "../rag/search";

function serializeDates<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, v) =>
      v instanceof Date ? v.toISOString() : v,
    ),
  ) as T;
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
      "Поиск свободных слотов. Используй перед записью. Не выдумывай слоты. Для «завтра» можно не передавать даты — или dateFrom=начало дня, dateTo=конец того же дня.",
    inputSchema: z.object({
      specialty: z.string().optional(),
      clinicId: z.string().optional(),
      doctorId: z.string().optional(),
      metro: z.string().optional(),
      dateFrom: z
        .string()
        .optional()
        .describe("ISO начала дня (локально), не одна и та же полуночь в dateTo"),
      dateTo: z
        .string()
        .optional()
        .describe("ISO конца дня; если равно dateFrom — сервер сам растянет на сутки"),
      limit: z.number().int().min(1).max(12).optional(),
    }),
    execute: async (input) => serializeDates(await searchSlots(input)),
  }),

  createAppointment: tool({
    description:
      "Создать запись. Обязательно передай confirmStartsAt = точное startsAt выбранного слота из searchSlots (то время, которое назвал пользователь). Если такого слота нет — не вызывай createAppointment, предложи ближайшие.",
    inputSchema: z.object({
      slotId: z.string().describe("id слота из searchSlots"),
      confirmStartsAt: z
        .string()
        .describe(
          "ISO startsAt того же слота. Должен совпасть с БД — защита от путаницы slotId.",
        ),
    }),
    execute: async ({ slotId, confirmStartsAt }) =>
      serializeDates(await createAppointment(slotId, confirmStartsAt)),
  }),

  listMyAppointments: tool({
    description: "Список активных записей демо-пациента.",
    inputSchema: z.object({}),
    execute: async () => serializeDates(await listMyAppointments()),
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
      "Перенести запись на другой свободный слот. Передай confirmStartsAt = startsAt нового слота.",
    inputSchema: z.object({
      appointmentId: z.string(),
      newSlotId: z.string(),
      confirmStartsAt: z.string().describe("ISO startsAt нового слота"),
    }),
    execute: async (input) =>
      serializeDates(await rescheduleAppointment(input)),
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
