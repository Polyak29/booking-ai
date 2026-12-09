import "dotenv/config";
import {
  cancelAppointment,
  createAppointment,
  listMyAppointments,
  searchSlots,
} from "../src/lib/booking/repository";
import { searchClinicDocs } from "../src/lib/rag/search";
import { getDb } from "../src/lib/db";

async function main() {
  await getDb();

  const slots = await searchSlots({
    specialty: "терапевт",
    metro: "Сокол",
    limit: 1,
  });
  if (!slots.length) throw new Error("No slots for therapist near Sokol");

  const startsAt =
    slots[0].startsAt instanceof Date
      ? slots[0].startsAt.toISOString()
      : String(slots[0].startsAt);
  const booked = await createAppointment(slots[0].id, startsAt);
  if (!booked.ok) throw new Error(`book failed: ${booked.error}`);

  const wrongTime = await createAppointment(
    slots[0].id,
    new Date(Date.now() + 86400000).toISOString(),
  );
  if (wrongTime.ok) throw new Error("mismatched confirmStartsAt should fail");

  const mine = await listMyAppointments();
  if (!mine.some((a) => a.appointmentId === booked.appointment?.appointmentId)) {
    throw new Error("appointment missing from list");
  }

  const twice = await createAppointment(slots[0].id, startsAt);
  if (twice.ok) throw new Error("double booking should fail");

  const cancelled = await cancelAppointment(booked.appointment!.appointmentId);
  if (!cancelled.ok) throw new Error(`cancel failed: ${cancelled.error}`);

  const docs = await searchClinicDocs("анализы крови подготовка");
  if (!docs.length) throw new Error("RAG returned no citations");

  console.log(
    JSON.stringify(
      {
        ok: true,
        slotId: slots[0].id,
        doubleBookBlocked: !twice.ok,
        citations: docs.map((d) => d.title),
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
