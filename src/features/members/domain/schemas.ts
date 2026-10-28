import { z } from "zod";
import { normalizeName, normalizePhone, normalizeRh, parseDecimal, RH_VALUES } from "./normalize";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .transform((v) => (v ? v : null))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal(""), z.null()])
  .optional()
  .transform((v) => v === "on" || v === "true");

/** Member form (create and edit). Values arrive as FormData strings. */
export const memberSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "Escribe el nombre completo.")
    .max(120, "Máximo 120 caracteres.")
    .transform(normalizeName),
  telefono: z
    .string()
    .transform((v, ctx) => {
      const phone = normalizePhone(v);
      if (!phone) {
        ctx.addIssue({ code: "custom", message: "Escribe un celular colombiano de 10 dígitos." });
        return z.NEVER;
      }
      return phone;
    }),
  rh: z
    .string()
    .optional()
    .nullable()
    .transform((v, ctx) => {
      if (!v) return null;
      const rh = normalizeRh(v);
      if (!rh) {
        ctx.addIssue({ code: "custom", message: `Elige un RH válido (${RH_VALUES.join(", ")}).` });
        return z.NEVER;
      }
      return rh;
    }),
  eps: optionalText(80),
  edad: z
    .string()
    .optional()
    .nullable()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 10 || n > 100) {
        ctx.addIssue({ code: "custom", message: "La edad debe estar entre 10 y 100 años." });
        return z.NEVER;
      }
      return n;
    }),
  peso_kg: z
    .string()
    .optional()
    .nullable()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = parseDecimal(v);
      if (n === null || n <= 20 || n >= 350) {
        ctx.addIssue({ code: "custom", message: "Escribe el peso en kg (por ejemplo 72,5)." });
        return z.NEVER;
      }
      return Math.round(n * 100) / 100;
    }),
  id_huella: optionalText(40),
  notas: optionalText(500),
  convenio: checkbox,
  autoriza_datos: checkbox,
  autoriza_whatsapp: checkbox,
});

export type MemberInput = z.output<typeof memberSchema>;

export function memberFormValues(formData: FormData) {
  const keys = Object.keys(memberSchema.shape) as (keyof typeof memberSchema.shape)[];
  return Object.fromEntries(keys.map((k) => [k, formData.get(k)]));
}
