import "dotenv/config";
import { searchSlots } from "../src/lib/booking/repository";
import { getDb } from "../src/lib/db";

async function main() {
  await getDb();
  const sokol = await searchSlots({ metro: "Сокол", limit: 5 });
  const any = await searchSlots({ limit: 3 });
  console.log(
    JSON.stringify(
      {
        ok: true,
        sokolCount: sokol.length,
        sample: sokol.slice(0, 2).map((s) => ({
          id: s.id,
          startsAt: s.startsAt,
          doctor: s.doctorName,
          metro: s.metro,
        })),
        anyCount: any.length,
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
