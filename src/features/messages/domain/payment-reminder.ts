import { z } from "zod";
import { daysSinceVisit, relativeVisitText } from "@/features/attendance/domain/summary";
import { whatsappLink } from "@/features/site/domain/whatsapp";
import { formatCOP, todayInBogota } from "@/shared/lib/format";
import type { EstadoSocio } from "@/shared/supabase/database.types";
import { firstName } from "./welcome";

export const REMINDER_KINDS = ["recordatorio_por_vencer", "recordatorio_vencido"] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export const REMINDER_VARIABLES = ["nombre", "plan", "monto", "fecha"] as const;
type ReminderVariable = (typeof REMINDER_VARIABLES)[number];

/** Days after a reminder during which the button turns into «Reenviar» (it is still allowed). */
export const REMINDER_COOLDOWN_DAYS = 3;

export const reminderTemplateSchema = z.object({
  texto: z
    .string()
    .trim()
    .min(10, "Escribe al menos 10 caracteres.")
    .max(600, "Máximo 600 caracteres.")
    .refine((value) => /\{nombre\}/.test(value), "Incluye {nombre} para saludar al socio."),
});

/** Which template a member gets: about to expire, or already overdue / never paid. Nobody else is reminded. */
export function reminderKindFor(status: EstadoSocio | null | undefined): ReminderKind | null {
  if (status === "por_vencer") return "recordatorio_por_vencer";
  if (status === "vencido" || status === "pendiente_pago") return "recordatorio_vencido";
  return null;
}

const dayMonthFormatter = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", timeZone: "UTC" });
const dayMonthYearFormatter = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-11-10" → "10 de noviembre"; the year is added only when it is not the current one (Colombia time). */
export function formatDayMonth(isoDate: string, today: string = todayInBogota()): string {
  const day = isoDate.slice(0, 10);
  const formatter = day.slice(0, 4) === today.slice(0, 4) ? dayMonthFormatter : dayMonthYearFormatter;
  return formatter.format(new Date(`${day}T00:00:00Z`));
}

export interface ReminderValues {
  nombre: string;
  plan: string;
  /** Price in force, or null when it is unknown. */
  monto: number | null;
  /** The payment due date (yyyy-mm-dd) or null when there is none. */
  fecha: string | null;
}

/** Fills {nombre}, {plan}, {monto} and {fecha}; unknown {placeholders} are left as typed. */
export function renderReminder(template: string, values: ReminderValues, today: string = todayInBogota()): string {
  const byKey: Record<ReminderVariable, string> = {
    nombre: firstName(values.nombre),
    plan: values.plan,
    monto: values.monto === null ? "tu mensualidad" : formatCOP(values.monto),
    fecha: values.fecha ? formatDayMonth(values.fecha, today) : "la fecha acordada",
  };
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in byKey ? byKey[key as ReminderVariable] : match));
}

/** The date a payment was due: the next payment date, or the membership start when nothing has been paid yet. */
export function dueDate(member: { proximo_pago: string | null; fecha_inicio: string | null }): string | null {
  return member.proximo_pago ?? member.fecha_inicio;
}

/** wa.me link that opens the member's chat with the message ready, or null when the phone is not valid. */
export function reminderLink(phone: string, message: string): string | null {
  return whatsappLink(phone, message);
}

/** Whole Colombia days since the last reminder (any of the two kinds), or null when never reminded. */
export function daysSinceReminder(lastReminderIso: string | null | undefined, today: string): number | null {
  return lastReminderIso ? daysSinceVisit(lastReminderIso, today) : null;
}

/** Reminded in the last 3 days: the button is muted and says «Reenviar». */
export function wasRemindedRecently(days: number | null): boolean {
  return days !== null && days < REMINDER_COOLDOWN_DAYS;
}

export function reminderLabel(days: number | null): string {
  return days === null ? "Sin recordatorio enviado" : `Último recordatorio: ${relativeVisitText(days)}`;
}

/** Most overdue first, then the soonest due; members with no date at all go last, ties by name. */
export function byUrgency(
  a: { proximo_pago: string | null; fecha_inicio: string | null; nombre: string },
  b: { proximo_pago: string | null; fecha_inicio: string | null; nombre: string },
): number {
  const dueA = dueDate(a);
  const dueB = dueDate(b);
  if (dueA !== dueB) {
    if (dueA === null) return 1;
    if (dueB === null) return -1;
    return dueA < dueB ? -1 : 1;
  }
  return a.nombre.localeCompare(b.nombre, "es");
}
