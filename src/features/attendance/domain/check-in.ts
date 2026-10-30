import { z } from "zod";
import { formatLongDate } from "@/shared/lib/format";
import type { IngresoResultado, ResultadoIngreso } from "@/shared/supabase/database.types";

/** Answer of registrar_ingreso, checked again here so a malformed reply can never reach the screen. */
const checkInResultSchema = z.object({
  resultado: z.enum(["ok", "invalido", "no_encontrado", "sin_membresia", "pago_pendiente", "ya_registrado", "limite_semanal", "demasiados"]),
  nombre: z.string().optional(),
  plan: z.string().optional(),
  proximo_pago: z.string().nullable().optional(),
  estado: z.enum(["al_dia", "por_vencer", "vencido", "pendiente_pago", "sin_membresia"]).optional(),
  dias_usados: z.number().int().nullable().optional(),
  dias_plan: z.number().int().nullable().optional(),
});

export function parseCheckInResult(raw: unknown): IngresoResultado | null {
  const parsed = checkInResultSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** What the screen shows: the database outcomes plus the one that only the app can know. */
export type CheckInOutcome = IngresoResultado | { resultado: "error_servidor" };

export type CheckInTone = "success" | "info" | "warning" | "danger";

export interface CheckInView {
  tone: CheckInTone;
  title: string;
  /** Extra lines under the title, already in Spanish. */
  lines: string[];
}

type CodeOnly = Exclude<ResultadoIngreso, "ok"> | "error_servidor";

const MESSAGES: Record<CodeOnly, CheckInView> = {
  invalido: { tone: "danger", title: "Escribe solo los números de tu documento.", lines: [] },
  no_encontrado: { tone: "danger", title: "No encontramos tu documento.", lines: ["Acércate a recepción."] },
  sin_membresia: { tone: "warning", title: "No tienes una membresía activa.", lines: ["Acércate a recepción."] },
  pago_pendiente: {
    tone: "warning",
    title: "Tienes un pago pendiente o aún no has cancelado tu membresía.",
    lines: ["Una vez pagues, vuelve a registrar tu ingreso."],
  },
  ya_registrado: { tone: "info", title: "Ya registraste tu ingreso hoy.", lines: [] },
  limite_semanal: { tone: "warning", title: "Ya superaste los días de tu plan.", lines: ["Vuelve la próxima semana."] },
  demasiados: { tone: "warning", title: "Demasiados intentos.", lines: ["Espera un minuto e inténtalo de nuevo."] },
  error_servidor: {
    tone: "danger",
    title: "No pudimos registrar tu ingreso.",
    lines: ["Revisa tu conexión e inténtalo de nuevo, o acércate a recepción."],
  },
};

/** Turns the outcome into the text of the result screen. Shows only: first name, plan, next payment date and days used. */
export function describeCheckIn(outcome: CheckInOutcome): CheckInView {
  if (outcome.resultado !== "ok") return MESSAGES[outcome.resultado];

  const lines: string[] = [];
  if (outcome.plan) lines.push(outcome.plan);
  if (outcome.proximo_pago) lines.push(`Tu próxima fecha de pago es el ${formatLongDate(outcome.proximo_pago)}.`);
  if (outcome.dias_usados != null && outcome.dias_plan != null) {
    lines.push(`Llevas ${outcome.dias_usados} de ${outcome.dias_plan} días esta semana.`);
  }
  if (outcome.estado === "por_vencer") lines.push("Tu pago vence pronto: acércate a recepción para renovar.");

  return { tone: "success", title: outcome.nombre ? `Hola, ${outcome.nombre}. Bienvenido` : "Bienvenido", lines };
}
