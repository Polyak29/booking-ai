/**
 * Invariants for Moscow clock — run before push. No LLM.
 */
import "dotenv/config";
import {
  cancelAppointment,
  createAppointment,
  searchSlots,
} from "../src/lib/booking/repository";
import {
  formatTime,
  makeSlotId,
  presentTimes,
  timeLabel,
  toMoscowOffsetIso,
} from "../src/lib/format";
import { getDb } from "../src/lib/db";

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

async function main() {
  const utcFifteen = new Date("2026-12-10T15:00:00.000Z");
  assert(formatTime(utcFifteen) === "18:00", `formatTime: ${formatTime(utcFifteen)}`);
  assert(
    toMoscowOffsetIso(utcFifteen) === "2026-12-10T18:00:00+03:00",
    toMoscowOffsetIso(utcFifteen),
  );
  assert(
    toMoscowOffsetIso("2026-12-10T15:00:00.000Z") === "2026-12-10T18:00:00+03:00",
    "string Z must convert",
  );
  const id = makeSlotId("doc-ivanova", utcFifteen);
  assert(!id.includes("Z"), id);
  assert(id.includes("T18-00-00"), id);
  assert(timeLabel(utcFifteen) === "10 декабря в 18:00 МСК", timeLabel(utcFifteen));

  const presented = presentTimes({
    id: "x",
    startsAt: "2026-12-10T15:00:00.000Z",
    endsAt: "2026-12-10T15:30:00.000Z",
  });
  assert(presented.startsAt === "2026-12-10T18:00:00+03:00", String(presented.startsAt));
  assert(presented.endsAt === "2026-12-10T18:30:00+03:00", String(presented.endsAt));
  assert(presented.timeLabel === "10 декабря в 18:00 МСК", presented.timeLabel);

  await getDb();
  await getDb();

  const rows = await searchSlots({
    specialty: "терапевт",
    metro: "Сокол",
    limit: 8,
  });
  assert(rows.length > 0, "no Sokol therapist slots");
  for (const row of rows) {
    assert(!row.id.includes("Z"), row.id);
    const hour = formatTime(row.startsAt);
    assert(row.id.includes(hour.replace(":", "-")), `${row.id} vs ${hour}`);
    const view = presentTimes(row);
    assert(String(view.startsAt).endsWith("+03:00"), String(view.startsAt));
    assert(view.timeLabel === timeLabel(row.startsAt), "UI/tool label mismatch");
  }

  const pick = rows.find((r) => formatTime(r.startsAt) === "18:00") ?? rows[0];
  const confirm = toMoscowOffsetIso(pick.startsAt);
  const booked = await createAppointment(pick.id, confirm);
  assert(booked.ok, JSON.stringify(booked));
  assert(
    booked.ok && timeLabel(booked.appointment!.startsAt) === timeLabel(pick.startsAt),
    "booked label mismatch",
  );

  const cancelled = await cancelAppointment(booked.appointment!.appointmentId);
  assert(cancelled.ok, JSON.stringify(cancelled));
  await getDb();
  const after = await searchSlots({ specialty: "терапевт", metro: "Сокол", limit: 8 });
  assert(after.every((r) => !r.id.includes("Z")), "UTC Z ids after reseed");

  console.log(
    JSON.stringify(
      {
        ok: true,
        sampleId: pick.id,
        sampleConfirm: confirm,
        sampleLabel: timeLabel(pick.startsAt),
        afterCount: after.length,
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
