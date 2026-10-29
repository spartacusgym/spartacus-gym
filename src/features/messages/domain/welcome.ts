import { z } from "zod";
import { whatsappLink } from "@/features/site/domain/whatsapp";

export const WELCOME_VARIABLES = ["nombre", "plan", "proximo_pago"] as const;
export type WelcomeVariable = (typeof WELCOME_VARIABLES)[number];

export const welcomeTemplateSchema = z.object({
  texto: z
    .string()
    .trim()
    .min(10, "Escribe al menos 10 caracteres.")
    .max(600, "Máximo 600 caracteres.")
    .refine((value) => /\{nombre\}/.test(value), "Incluye {nombre} para saludar al socio."),
});

export interface WelcomeValues {
  nombre: string;
  plan: string;
  /** Already formatted for reading (dd/mm/aaaa), or null before the first payment. */
  proximoPago: string | null;
}

/** First word of the member's name: «¡Hola Carlos!» reads better than the full name. */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

/** Fills {nombre}, {plan} and {proximo_pago}; unknown {placeholders} are left as typed. */
export function renderWelcome(template: string, values: WelcomeValues): string {
  const byKey: Record<WelcomeVariable, string> = {
    nombre: firstName(values.nombre),
    plan: values.plan,
    proximo_pago: values.proximoPago ?? "por definir",
  };
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in byKey ? byKey[key as WelcomeVariable] : match));
}

/** wa.me link that opens the member's chat with the message ready, or null when the phone is not valid. */
export function welcomeLink(phone: string, message: string): string | null {
  return whatsappLink(phone, message);
}
