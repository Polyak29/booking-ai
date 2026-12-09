import "dotenv/config";
import { addDays, startOfDay, endOfDay } from "date-fns";
import { searchSlots } from "../src/lib/booking/repository";
import { getDb } from "../src/lib/db";

async function main() {
  await getDb();
  const tomorrow = addDays(new Date(), 1);
  const cases = [
    { label: "metro only", params: { metro: "Сокол", specialty: "терапевт", limit: 8 } },
    {
      label: "tomorrow local day",
      params: {
        metro: "Сокол",
        specialty: "терапевт",
        dateFrom: startOfDay(tomorrow).toISOString(),
        dateTo: endOfDay(tomorrow).toISOString(),
        limit: 8,
      },
    },
    {
      label: "tomorrow UTC calendar (bad)",
      params: {
        metro: "Сокол",
        specialty: "терапевт",
        dateFrom: "2026-11-26T00:00:00.000Z",
        dateTo: "2026-11-26T23:59:59.000Z",
        limit: 8,
      },
    },
    {
      label: "tomorrow start==end",
      params: {
        metro: "Сокол",
        specialty: "терапевт",
        dateFrom: startOfDay(tomorrow).toISOString(),
        dateTo: startOfDay(tomorrow).toISOString(),
        limit: 8,
      },
    },
  ] as const;

  for (const c of cases) {
    const rows = await searchSlots({ ...c.params });
    console.log(
      c.label,
      rows.length,
      rows.slice(0, 2).map((r) => r.startsAt),
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
