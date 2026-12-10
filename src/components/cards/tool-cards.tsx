"use client";

import { formatDateTime } from "@/lib/format";

function CardShell({
  title,
  children,
  tone = "default",
}: {
  title: string;
  children: React.ReactNode;
  tone?: "default" | "success" | "warn";
}) {
  const border =
    tone === "success"
      ? "border-emerald-300/70 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/40"
      : tone === "warn"
        ? "border-amber-300/70 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/40"
        : "border-zinc-200 bg-white/90 dark:border-zinc-700 dark:bg-zinc-900/80";

  return (
    <div className={`rounded-2xl border p-3 shadow-sm ${border}`}>
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
        {title}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Item({
  title,
  lines,
}: {
  title: string;
  lines: Array<string | null | undefined>;
}) {
  return (
    <div className="rounded-xl bg-zinc-50 px-3 py-2 dark:bg-zinc-800/70">
      <div className="font-medium text-zinc-900 dark:text-zinc-50">{title}</div>
      {lines.filter(Boolean).map((line) => (
        <div key={line} className="text-sm text-zinc-600 dark:text-zinc-300">
          {line}
        </div>
      ))}
    </div>
  );
}

export function SpecialtyCards({
  items,
}: {
  items: Array<{ id: string; name: string; slug: string }>;
}) {
  if (!items.length) {
    return <CardShell title="Специальности">Ничего не найдено</CardShell>;
  }
  return (
    <CardShell title="Специальности">
      {items.map((item) => (
        <Item key={item.id} title={item.name} lines={[`slug: ${item.slug}`]} />
      ))}
    </CardShell>
  );
}

export function ClinicCards({
  items,
}: {
  items: Array<{
    id: string;
    name: string;
    address: string;
    metro: string;
    district: string;
  }>;
}) {
  if (!items.length) {
    return <CardShell title="Клиники">Ничего не найдено</CardShell>;
  }
  return (
    <CardShell title="Клиники">
      {items.map((item) => (
        <Item
          key={item.id}
          title={item.name}
          lines={[item.address, `м. ${item.metro} · ${item.district}`]}
        />
      ))}
    </CardShell>
  );
}

export function DoctorCards({
  items,
}: {
  items: Array<{
    id: string;
    fullName: string;
    specialtyName: string;
    clinicName: string;
    metro: string;
    experienceYears: number;
    bio: string;
  }>;
}) {
  if (!items.length) {
    return <CardShell title="Врачи">Ничего не найдено</CardShell>;
  }
  return (
    <CardShell title="Врачи">
      {items.map((item) => (
        <Item
          key={item.id}
          title={item.fullName}
          lines={[
            `${item.specialtyName} · стаж ${item.experienceYears} лет`,
            `${item.clinicName}, м. ${item.metro}`,
            item.bio,
          ]}
        />
      ))}
    </CardShell>
  );
}

export function SlotCards({
  items,
}: {
  items: Array<{
    id: string;
    startsAt: string | Date;
    doctorName: string;
    specialtyName: string;
    clinicName: string;
    metro: string;
  }>;
}) {
  if (!items.length) {
    return (
      <CardShell title="Свободные слоты" tone="warn">
        Свободных слотов нет. Измените день или клинику.
      </CardShell>
    );
  }
  return (
    <CardShell title="Свободные слоты">
      {items.map((item) => (
        <Item
          key={item.id}
          title={`${formatDateTime(item.startsAt)} МСК`}
          lines={[
            `${item.doctorName} · ${item.specialtyName}`,
            `${item.clinicName}, м. ${item.metro}`,
            `slotId: ${item.id}`,
          ]}
        />
      ))}
    </CardShell>
  );
}

export function AppointmentCards({
  items,
}: {
  items: Array<{
    appointmentId: string;
    status: string;
    startsAt: string | Date;
    doctorName: string;
    specialtyName: string;
    clinicName: string;
    metro: string;
  }>;
}) {
  if (!items.length) {
    return <CardShell title="Мои записи">Активных записей нет</CardShell>;
  }
  return (
    <CardShell title="Мои записи" tone="success">
      {items.map((item) => (
        <Item
          key={item.appointmentId}
          title={`${formatDateTime(item.startsAt)} МСК`}
          lines={[
            `${item.doctorName} · ${item.specialtyName}`,
            `${item.clinicName}, м. ${item.metro}`,
            `status: ${item.status} · id: ${item.appointmentId}`,
          ]}
        />
      ))}
    </CardShell>
  );
}

export function BookingResultCard({
  result,
}: {
  result: {
    ok: boolean;
    error?: string;
    message?: string;
    appointment?: {
      appointmentId: string;
      startsAt: string | Date;
      doctorName: string;
      specialtyName: string;
      clinicName: string;
      metro: string;
    };
  };
}) {
  if (!result.ok) {
    return (
      <CardShell title="Запись" tone="warn">
        {result.error ?? "Не удалось выполнить действие"}
      </CardShell>
    );
  }

  if (result.appointment) {
    const a = result.appointment;
    return (
      <CardShell title="Запись подтверждена" tone="success">
        <Item
          title={`${formatDateTime(a.startsAt)} МСК`}
          lines={[
            `${a.doctorName} · ${a.specialtyName}`,
            `${a.clinicName}, м. ${a.metro}`,
            `id: ${a.appointmentId}`,
          ]}
        />
      </CardShell>
    );
  }

  return (
    <CardShell title="Запись" tone="success">
      {result.message ?? "Готово"}
    </CardShell>
  );
}

export function CitationCards({
  items,
}: {
  items: Array<{
    documentId: string;
    title: string;
    sourcePath: string;
    excerpt: string;
    score: number;
  }>;
}) {
  if (!items.length) {
    return (
      <CardShell title="Документы клиники" tone="warn">
        Подходящих фрагментов не нашлось.
      </CardShell>
    );
  }
  return (
    <CardShell title="Цитаты из документов">
      {items.map((item) => (
        <div
          key={`${item.documentId}-${item.excerpt.slice(0, 24)}`}
          className="rounded-xl border-l-4 border-sky-400 bg-sky-50/80 px-3 py-2 dark:border-sky-600 dark:bg-sky-950/40"
        >
          <div className="font-medium text-zinc-900 dark:text-zinc-50">
            {item.title}
          </div>
          <div className="mt-1 text-sm text-zinc-700 dark:text-zinc-200">
            «{item.excerpt}»
          </div>
          <div className="mt-1 text-xs text-zinc-500">{item.sourcePath}</div>
        </div>
      ))}
    </CardShell>
  );
}

export function ToolPending({ label }: { label: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-300 px-3 py-2 text-sm text-zinc-500 dark:border-zinc-600">
      {label}…
    </div>
  );
}
