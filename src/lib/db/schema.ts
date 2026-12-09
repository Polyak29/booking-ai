import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const specialties = pgTable("specialties", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
});

export const clinics = pgTable("clinics", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  metro: text("metro").notNull(),
  district: text("district").notNull(),
});

export const doctors = pgTable("doctors", {
  id: text("id").primaryKey(),
  fullName: text("full_name").notNull(),
  specialtyId: text("specialty_id")
    .notNull()
    .references(() => specialties.id),
  clinicId: text("clinic_id")
    .notNull()
    .references(() => clinics.id),
  experienceYears: integer("experience_years").notNull(),
  bio: text("bio").notNull(),
});

export const patients = pgTable("patients", {
  id: text("id").primaryKey(),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
});

export const slots = pgTable(
  "slots",
  {
    id: text("id").primaryKey(),
    doctorId: text("doctor_id")
      .notNull()
      .references(() => doctors.id),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    isBooked: boolean("is_booked").notNull().default(false),
  },
  (table) => [uniqueIndex("slots_doctor_starts_idx").on(table.doctorId, table.startsAt)],
);

export const appointments = pgTable("appointments", {
  id: text("id").primaryKey(),
  patientId: text("patient_id")
    .notNull()
    .references(() => patients.id),
  slotId: text("slot_id")
    .notNull()
    .references(() => slots.id)
    .unique(),
  status: text("status").notNull().default("confirmed"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const documents = pgTable("documents", {
  id: text("id").primaryKey(),
  clinicId: text("clinic_id").references(() => clinics.id),
  title: text("title").notNull(),
  sourcePath: text("source_path").notNull(),
});

export const documentChunks = pgTable("document_chunks", {
  id: text("id").primaryKey(),
  documentId: text("document_id")
    .notNull()
    .references(() => documents.id),
  chunkIndex: integer("chunk_index").notNull(),
  content: text("content").notNull(),
});

/** Demo LLM usage meter. IP is stored hashed; used only on Vercel. */
export const llmCalls = pgTable("llm_calls", {
  id: text("id").primaryKey(),
  ipHash: text("ip_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Specialty = typeof specialties.$inferSelect;
export type Clinic = typeof clinics.$inferSelect;
export type Doctor = typeof doctors.$inferSelect;
export type Slot = typeof slots.$inferSelect;
export type Appointment = typeof appointments.$inferSelect;
export type DocumentRow = typeof documents.$inferSelect;
export type DocumentChunk = typeof documentChunks.$inferSelect;
export type LlmCall = typeof llmCalls.$inferSelect;
