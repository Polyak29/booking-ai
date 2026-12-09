import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";
import * as schema from "./schema";
import { migrate } from "./migrate";
import { ensureFutureSlots, seedIfEmpty } from "./seed";

export type Db =
  | PgliteDatabase<typeof schema>
  | PostgresJsDatabase<typeof schema>;

declare global {
  // eslint-disable-next-line no-var
  var __bookingDbPromise: Promise<Db> | undefined;
}

async function createDb(): Promise<Db> {
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl) {
    const client = postgres(databaseUrl, { prepare: false, max: 1 });
    const db = drizzlePostgres(client, { schema });
    await migrate(db);
    await seedIfEmpty(db);
    return db;
  }

  const dataDir = path.join(process.cwd(), ".data", "pglite");
  fs.mkdirSync(dataDir, { recursive: true });

  const client = new PGlite(dataDir);
  const db = drizzlePglite(client, { schema });
  await migrate(db);
  await seedIfEmpty(db);
  return db;
}

export async function getDb(): Promise<Db> {
  if (!globalThis.__bookingDbPromise) {
    globalThis.__bookingDbPromise = createDb();
  }
  const db = await globalThis.__bookingDbPromise;
  // Slots were seeded relative to first run date; refresh when they age out.
  await ensureFutureSlots(db);
  return db;
}
