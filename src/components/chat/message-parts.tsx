"use client";

import type { UIMessage } from "ai";
import type { BookingTools } from "@/lib/ai/tools";
import {
  AppointmentCards,
  BookingResultCard,
  CitationCards,
  ClinicCards,
  DoctorCards,
  SlotCards,
  SpecialtyCards,
  ToolPending,
} from "@/components/cards/tool-cards";

type BookingMessage = UIMessage<never, never, BookingTools>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function MessageParts({ message }: { message: BookingMessage }) {
  return (
    <div className="flex flex-col gap-2">
      {message.parts.map((part, index) => {
        const key = `${message.id}-${index}`;

        if (part.type === "text") {
          if (!part.text.trim()) return null;
          return (
            <div
              key={key}
              className="whitespace-pre-wrap text-[15px] leading-relaxed text-zinc-800 dark:text-zinc-100"
            >
              {part.text}
            </div>
          );
        }

        if (part.type === "tool-searchSpecialties") {
          if (part.state !== "output-available") {
            return <ToolPending key={key} label="Ищу специальности" />;
          }
          return (
            <SpecialtyCards
              key={key}
              items={part.output as Array<{ id: string; name: string; slug: string }>}
            />
          );
        }

        if (part.type === "tool-searchClinics") {
          if (part.state !== "output-available") {
            return <ToolPending key={key} label="Ищу клиники" />;
          }
          return (
            <ClinicCards
              key={key}
              items={
                part.output as Array<{
                  id: string;
                  name: string;
                  address: string;
                  metro: string;
                  district: string;
                }>
              }
            />
          );
        }

        if (part.type === "tool-searchDoctors") {
          if (part.state !== "output-available") {
            return <ToolPending key={key} label="Ищу врачей" />;
          }
          return (
            <DoctorCards
              key={key}
              items={
                part.output as Array<{
                  id: string;
                  fullName: string;
                  specialtyName: string;
                  clinicName: string;
                  metro: string;
                  experienceYears: number;
                  bio: string;
                }>
              }
            />
          );
        }

        if (part.type === "tool-searchSlots") {
          if (part.state !== "output-available") {
            return <ToolPending key={key} label="Ищу свободные слоты" />;
          }
          return (
            <SlotCards
              key={key}
              items={
                part.output as unknown as Array<{
                  id: string;
                  startsAt: string;
                  doctorName: string;
                  specialtyName: string;
                  clinicName: string;
                  metro: string;
                }>
              }
            />
          );
        }

        if (
          part.type === "tool-createAppointment" ||
          part.type === "tool-cancelAppointment" ||
          part.type === "tool-rescheduleAppointment"
        ) {
          if (part.state !== "output-available") {
            return <ToolPending key={key} label="Обновляю запись" />;
          }
          return (
            <BookingResultCard
              key={key}
              result={part.output as {
                ok: boolean;
                error?: string;
                message?: string;
                appointment?: {
                  appointmentId: string;
                  startsAt: string;
                  doctorName: string;
                  specialtyName: string;
                  clinicName: string;
                  metro: string;
                };
              }}
            />
          );
        }

        if (part.type === "tool-listMyAppointments") {
          if (part.state !== "output-available") {
            return <ToolPending key={key} label="Загружаю ваши записи" />;
          }
          return (
            <AppointmentCards
              key={key}
              items={
                part.output as unknown as Array<{
                  appointmentId: string;
                  status: string;
                  startsAt: string;
                  doctorName: string;
                  specialtyName: string;
                  clinicName: string;
                  metro: string;
                }>
              }
            />
          );
        }

        if (part.type === "tool-searchClinicDocs") {
          if (part.state !== "output-available") {
            return <ToolPending key={key} label="Ищу в документах клиники" />;
          }
          return (
            <CitationCards
              key={key}
              items={
                part.output as Array<{
                  documentId: string;
                  title: string;
                  sourcePath: string;
                  excerpt: string;
                  score: number;
                }>
              }
            />
          );
        }

        if (isRecord(part) && typeof part.type === "string" && part.type.startsWith("tool-")) {
          return (
            <ToolPending
              key={key}
              label={`Инструмент ${part.type.replace("tool-", "")}`}
            />
          );
        }

        return null;
      })}
    </div>
  );
}
