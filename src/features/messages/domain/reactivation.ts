import { z } from "zod";
import { daysSinceVisit, relativeVisitText } from "@/features/attendance/domain/summary";
import { whatsappLink } from "@/features/site/domain/whatsapp";
import { firstName } from "./welcome";

export const REACTIVATION_VARIABLES = ["nombre"] as const;

/** Days after a «come back» message during which the button turns into «Reenviar» (it is still allowed). */
export const CONTACT_COOLDOWN_DAYS = 7;

export const reactivationTemplateSchema = z.object({
  texto: z
    .string()
    .trim()
    .min(10, "Escribe al menos 10 caracteres.")
    .max(600, "Máximo 600 caracteres.")
    .refine((value) => /\{nombre\}/.test(value), "Incluye {nombre} para saludar al socio."),
});

/** Fills {nombre} with the member's first name; unknown {placeholders} are left as typed. */
export function renderReactivation(template: string, fullName: string): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key === "nombre" ? firstName(fullName) : match));
}

/** wa.me link that opens the member's chat with the message ready, or null when the phone is not valid. */
export function reactivationLink(phone: string, message: string): string | null {
  return whatsappLink(phone, message);
}

/** Whole Colombia days since the last «come back» message, or null when the member was never contacted. */
export function daysSinceContact(lastContactIso: string | null | undefined, today: string): number | null {
  return lastContactIso ? daysSinceVisit(lastContactIso, today) : null;
}

/** Contacted less than a week ago: the button is muted and says «Reenviar». */
export function wasContactedRecently(days: number | null): boolean {
  return days !== null && days < CONTACT_COOLDOWN_DAYS;
}

/** Filter «Sin contactar»: never contacted, or contacted a week or more ago. */
export function needsContact(days: number | null): boolean {
  return !wasContactedRecently(days);
}

export function contactLabel(days: number | null): string {
  return days === null ? "Sin contactar" : `Último contacto: ${relativeVisitText(days)}`;
}
