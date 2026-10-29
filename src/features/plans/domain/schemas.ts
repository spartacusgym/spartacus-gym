import { z } from "zod";
import { cleanDays, type PlanSchedule } from "./frequency";

const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal(""), z.null()])
  .optional()
  .transform((v) => v === "on" || v === "true");

function integerInRange(message: string, min: number, max: number) {
  return z
    .string()
    .trim()
    .transform((value, ctx) => {
      const n = Number(value);
      if (value === "" || !Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return n;
    });
}

const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Usa horas en formato HH:MM.");

const scheduleListSchema = z
  .array(
    z.object({
      dias: z.array(z.number().int().min(1).max(7)).min(1, "Cada franja necesita al menos un día."),
      hora_inicio: timeOfDay,
      hora_fin: timeOfDay,
    }),
  )
  .max(8, "Máximo 8 franjas.");

/** One benefit per line; blank lines are dropped. */
export function parseBenefits(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export interface PlanInput {
  nombre: string;
  precio: number;
  duracion_meses: number;
  cupo_personas: 1 | 2;
  frecuencia: "todos_los_dias" | "dias_por_semana" | "horario";
  dias_por_semana: number | null;
  descripcion: string | null;
  beneficios: string[];
  publico: boolean;
  destacado: boolean;
  activo: boolean;
  orden: number;
  horarios: PlanSchedule[];
}

/** Plan form (create and edit). Values arrive as FormData strings; `horarios` is a JSON array built by the form. */
export const planSchema = z
  .object({
    nombre: z.string().trim().min(2, "Escribe el nombre del plan.").max(60, "Máximo 60 caracteres."),
    precio: z
      .string()
      .transform((v) => v.replace(/[\s.$]/g, ""))
      .pipe(integerInRange("Escribe el precio en pesos, solo números.", 0, 50_000_000)),
    duracion_meses: integerInRange("La duración va de 1 a 12 meses.", 1, 12),
    cupo_personas: z.enum(["1", "2"], { message: "Elige el cupo de personas." }).transform((v) => Number(v) as 1 | 2),
    frecuencia: z.enum(["todos_los_dias", "dias_por_semana", "horario"], { message: "Elige la frecuencia del plan." }),
    dias_por_semana: z.string().trim().optional(),
    descripcion: z.string().trim().max(300, "Máximo 300 caracteres.").optional(),
    beneficios: z.string().optional(),
    publico: checkbox,
    destacado: checkbox,
    activo: checkbox,
    orden: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || "0")
      .pipe(integerInRange("El orden es un número de 0 a 999.", 0, 999)),
    horarios: z.string().optional(),
  })
  .transform((raw, ctx): PlanInput => {
    const fail = (path: string, message: string) => {
      ctx.addIssue({ code: "custom", message, path: [path] });
      return z.NEVER;
    };

    let daysPerWeek: number | null = null;
    if (raw.frecuencia !== "todos_los_dias" && raw.dias_por_semana) {
      const n = Number(raw.dias_por_semana);
      if (!Number.isInteger(n) || n < 1 || n > 6) return fail("dias_por_semana", "Los días por semana van de 1 a 6.");
      daysPerWeek = n;
    }
    if (raw.frecuencia === "dias_por_semana" && daysPerWeek === null) {
      return fail("dias_por_semana", "Indica cuántos días por semana.");
    }

    let horarios: PlanSchedule[] = [];
    if (raw.frecuencia === "horario") {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw.horarios || "[]");
      } catch {
        return fail("horarios", "No se pudieron leer las franjas. Vuelve a cargarlas.");
      }
      const result = scheduleListSchema.safeParse(parsed);
      if (!result.success) return fail("horarios", result.error.issues[0]?.message ?? "Revisa las franjas.");
      if (result.data.length === 0) return fail("horarios", "Agrega al menos una franja de horario.");
      if (result.data.some((s) => s.hora_fin <= s.hora_inicio)) return fail("horarios", "La hora de fin debe ser posterior a la de inicio.");
      horarios = result.data.map((s) => ({ ...s, dias: cleanDays(s.dias) }));
    }

    if (raw.destacado && !(raw.publico && raw.activo)) {
      return fail("destacado", "Solo un plan público y activo puede ser el destacado.");
    }

    return {
      nombre: raw.nombre,
      precio: raw.precio,
      duracion_meses: raw.duracion_meses,
      cupo_personas: raw.cupo_personas,
      frecuencia: raw.frecuencia,
      dias_por_semana: daysPerWeek,
      descripcion: raw.descripcion ? raw.descripcion : null,
      beneficios: parseBenefits(raw.beneficios),
      publico: raw.publico,
      destacado: raw.destacado,
      activo: raw.activo,
      orden: raw.orden,
      horarios,
    };
  })
  .superRefine((plan, ctx) => {
    if (plan.beneficios.length > 8) ctx.addIssue({ code: "custom", message: "Máximo 8 beneficios.", path: ["beneficios"] });
    if (plan.beneficios.some((b) => b.length > 80)) {
      ctx.addIssue({ code: "custom", message: "Cada beneficio admite hasta 80 caracteres.", path: ["beneficios"] });
    }
  });
