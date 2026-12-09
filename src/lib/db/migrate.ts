import { sql } from "drizzle-orm";

type Executable = {
  execute: (query: ReturnType<typeof sql>) => Promise<unknown>;
};

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS specialties (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE
    )`,
  `CREATE TABLE IF NOT EXISTS clinics (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      metro TEXT NOT NULL,
      district TEXT NOT NULL
    )`,
  `CREATE TABLE IF NOT EXISTS doctors (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      specialty_id TEXT NOT NULL REFERENCES specialties(id),
      clinic_id TEXT NOT NULL REFERENCES clinics(id),
      experience_years INTEGER NOT NULL,
      bio TEXT NOT NULL
    )`,
  `CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL
    )`,
  `CREATE TABLE IF NOT EXISTS slots (
      id TEXT PRIMARY KEY,
      doctor_id TEXT NOT NULL REFERENCES doctors(id),
      starts_at TIMESTAMPTZ NOT NULL,
      ends_at TIMESTAMPTZ NOT NULL,
      is_booked BOOLEAN NOT NULL DEFAULT FALSE
    )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS slots_doctor_starts_idx
      ON slots (doctor_id, starts_at)`,
  `CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id),
      slot_id TEXT NOT NULL UNIQUE REFERENCES slots(id),
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
  `CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      clinic_id TEXT REFERENCES clinics(id),
      title TEXT NOT NULL,
      source_path TEXT NOT NULL
    )`,
  `CREATE TABLE IF NOT EXISTS document_chunks (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL REFERENCES documents(id),
      chunk_index INTEGER NOT NULL,
      content TEXT NOT NULL
    )`,
  `CREATE TABLE IF NOT EXISTS llm_calls (
      id TEXT PRIMARY KEY,
      ip_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
  `CREATE INDEX IF NOT EXISTS llm_calls_created_at_idx ON llm_calls (created_at)`,
  `CREATE INDEX IF NOT EXISTS llm_calls_ip_created_idx ON llm_calls (ip_hash, created_at)`,
];

export async function migrate(db: Executable) {
  for (const statement of STATEMENTS) {
    await db.execute(sql.raw(statement));
  }
}
