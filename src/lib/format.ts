import { format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";

export function formatDateTime(value: string | Date) {
  const date = typeof value === "string" ? parseISO(value) : value;
  return format(date, "d MMMM, HH:mm", { locale: ru });
}
