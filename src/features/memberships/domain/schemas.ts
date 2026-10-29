import { z } from "zod";
import type { MetodoPago, MotivoCancelacion } from "@/shared/supabase/database.types";

/** Payment methods recepción can pick; «migración» belongs to the importer only. */
export const PAYMENT_METHODS = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
  { value: "bre_b", label: "Bre-B" },
  { value: "datafono", label: "Datáfono" },
  { value: "otro", label: "Otro" },
] as const satisfies readonly { value: MetodoPago; label: string }[];

export const METHOD_LABEL: Record<MetodoPago, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  bre_b: "Bre-B",
  datafono: "Datáfono",
  otro: "Otro",
  migracion: "Migración",
};

export const CANCEL_REASONS = [
  { value: "dejo_de_asistir", label: "Dejó de asistir" },
  { value: "cambio_de_plan", label: "Cambio de plan" },
  { value: "viaje", label: "Viaje" },
  { value: "salud", label: "Salud" },
  { value: "precio", label: "Precio" },
  { value: "otro", label: "Otro" },
] as const satisfies readonly { value: MotivoCancelacion; label: string }[];

export const CANCEL_REASON_LABEL = Object.fromEntries(CANCEL_REASONS.map((r) => [r.value, r.label])) as Record<MotivoCancelacion, string>;

export const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal(""), z.null()])
  .optional()
  .transform((v) => v === "on" || v === "true");

/** Amount in pesos typed with or without separators ("90.000", "$ 90 000"). */
export const pesos = (message: string) =>
  z
    .string()
    .transform((v) => v.replace(/[\s.$]/g, ""))
    .transform((value, ctx) => {
      const n = Number(value);
      if (value === "" || !Number.isInteger(n) || n < 0 || n > 50_000_000) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return n;
    });

export const isoDate = (message: string) =>
  z.string().refine((value) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return false;
    const [, y, m, d] = match.map(Number);
    return y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
  }, message);

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .optional()
    .transform((v) => (v ? v : null));

const paymentMethod = z.enum(PAYMENT_METHODS.map((m) => m.value) as [MetodoPago, ...MetodoPago[]], { message: "Elige el método de pago." });

/** Why a second person cannot be attached to a plan, or null when the pair is valid (PRD M7 rule 3). */
export function partnerError(plan: { cupo_personas: number }, socioId: string, parejaId: string | null): string | null {
  if (plan.cupo_personas === 2 && !parejaId) return "El Plan Pareja necesita al acompañante.";
  if (plan.cupo_personas !== 2 && parejaId) return "Este plan no admite acompañante.";
  if (parejaId && parejaId === socioId) return "El acompañante debe ser otra persona.";
  return null;
}

/** Assign-membership form: the plan, the agreed price and, optionally, the first payment in the same step. */
export const assignMembershipSchema = z
  .object({
    socio_id: z.uuid("Socio no encontrado."),
    plan_id: z.uuid("Elige un plan."),
    precio: pesos("Escribe el precio en pesos, solo números."),
    fecha_inicio: isoDate("Elige una fecha de inicio válida."),
    pareja_id: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : null))
      .pipe(z.uuid("Acompañante no encontrado.").nullable()),
    notas: optionalText(500),
    con_pago: checkbox,
    pago_monto: z.string().optional(),
    pago_metodo: z.string().optional(),
    pago_referencia: optionalText(60),
  })
  .transform((value, ctx) => {
    const { con_pago, pago_monto, pago_metodo, pago_referencia, ...rest } = value;
    if (!con_pago) return { ...rest, pago: null };

    const monto = pesos("Escribe el monto en pesos, solo números.").safeParse(pago_monto ?? "");
    if (!monto.success) ctx.addIssue({ code: "custom", path: ["pago_monto"], message: monto.error.issues[0].message });
    const metodo = paymentMethod.safeParse(pago_metodo);
    if (!metodo.success) ctx.addIssue({ code: "custom", path: ["pago_metodo"], message: metodo.error.issues[0].message });
    if (!monto.success || !metodo.success) return z.NEVER;
    return { ...rest, pago: { monto: monto.data, metodo: metodo.data, referencia: pago_referencia } };
  });

export const paymentSchema = z.object({
  membresia_id: z.uuid("Membresía no encontrada."),
  monto: pesos("Escribe el monto en pesos, solo números."),
  metodo: paymentMethod,
  referencia: optionalText(60),
});

/** Cancellation form: today by default, never in the future (the database also rejects dates before the start). */
export function cancelSchema(today: string) {
  return z.object({
    membresia_id: z.uuid("Membresía no encontrada."),
    fecha: isoDate("Elige una fecha válida.").refine((value) => value <= today, "La fecha de cancelación no puede ser futura."),
    motivo: z.enum(CANCEL_REASONS.map((r) => r.value) as [MotivoCancelacion, ...MotivoCancelacion[]], { message: "Elige el motivo." }),
  });
}

export const voidPaymentSchema = z.object({
  pago_id: z.uuid("Pago no encontrado."),
  motivo: optionalText(200),
});
