import "dotenv/config";
import { getDb } from "../src/lib/db";
import { countOpenSlots } from "../src/lib/booking/repository";
import { countChunks } from "../src/lib/rag/search";

async function main() {
  await getDb();
  const [openSlots, chunks] = await Promise.all([
    countOpenSlots(),
    countChunks(),
  ]);
  console.log(
    JSON.stringify(
      {
        ok: true,
        openSlots,
        documentChunks: chunks,
        mode: process.env.DATABASE_URL ? "postgres" : "pglite",
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
