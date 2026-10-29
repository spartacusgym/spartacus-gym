import { z } from "zod";
import { addDays } from "@/features/member-import/domain/dates";
import type { MotivoPrecio, OrigenPrecio } from "@/shared/supabase/database.types";
import { checkbox, isoDate, optionalText, pesos } from "./schemas";

/** Reasons the administrator can give for a price change. */
export const PRICE_REASONS = [
  { value: "aumento_de_costos", label: "Aumento de costos" },
  { value: "descuento", label: "Descuento" },
  { value: "acuerdo", label: "Acuerdo con el socio" },
  { value: "otro", label: "Otro" },
] as const satisfies readonly { value: MotivoPrecio; label: string }[];

export const PRICE_REASON_LABEL = Object.fromEntries(PRICE_REASONS.map((r) => [r.value, r.label])) as Record<MotivoPrecio, string>;

export const PRICE_ORIGIN_LABEL: Record<OrigenPrecio, string> = {
  asignacion: "Al asignar la membresía",
  importacion: "Importado",
  manual: "Cambio manual",
  masivo: "Cambio masivo por plan",
};

/** A price can be scheduled up to a year ahead; the database enforces the same limit. */
export const MAX_ADVANCE_DAYS = 366;

/** A row of the price history, as much as the rules need. */
export interface PriceEntry {
  precio: number;
  vigente_desde: string;
  creado_en: string;
}

/**
 * Default day a new price starts: the next payment date, so the period already paid keeps its price. For a member who
 * is overdue or has not paid yet it falls back to today, because a price never applies to the past.
 */
export function defaultEffectiveDate(nextPayment: string | null, today: string): string {
  return nextPayment && nextPayment > today ? nextPayment : today;
}

const newestFirst = (a: PriceEntry, b: PriceEntry) =>
  a.vigente_desde === b.vigente_desde ? b.creado_en.localeCompare(a.creado_en) : b.vigente_desde.localeCompare(a.vigente_desde);

/**
 * Row whose price rules on `date`: the latest one dated on or before it, a tie going to the most recently saved. Before
 * the membership starts nothing is dated yet, so the price agreed on assignment (the first row) rules. Mirrors `precio_en`.
 */
export function entryInForce<T extends PriceEntry>(entries: readonly T[], date: string): T | null {
  const started = [...entries].filter((e) => e.vigente_desde <= date).sort(newestFirst)[0];
  if (started) return started;
  return [...entries].sort((a, b) => a.vigente_desde.localeCompare(b.vigente_desde) || a.creado_en.localeCompare(b.creado_en))[0] ?? null;
}

export function priceInForce(entries: readonly PriceEntry[], date: string): number | null {
  return entryInForce(entries, date)?.precio ?? null;
}

/** The next scheduled change that actually differs from today's price, or null when nothing is pending. */
export function scheduledChange(entries: readonly PriceEntry[], today: string): PriceEntry | null {
  const current = priceInForce(entries, today);
  const days = [...new Set(entries.filter((e) => e.vigente_desde > today).map((e) => e.vigente_desde))].sort();
  for (const day of days) {
    const effective = entryInForce(entries, day);
    if (effective && effective.precio !== current) return effective;
  }
  return null;
}

const effectiveDate = (today: string) =>
  isoDate("Elige una fecha válida.")
    .refine((value) => value >= today, "El precio nuevo aplica desde hoy o una fecha futura.")
    .refine((value) => value <= addDays(today, MAX_ADVANCE_DAYS), "La fecha no puede estar a más de un año.");

const reason = z.enum(PRICE_REASONS.map((r) => r.value) as [MotivoPrecio, ...MotivoPrecio[]], { message: "Elige el motivo." });

/** «Cambiar precio» form on one membership (administrator). */
export function priceChangeSchema(today: string) {
  return z.object({
    membresia_id: z.uuid("Membresía no encontrada."),
    precio: pesos("Escribe el precio en pesos, solo números."),
    vigente_desde: effectiveDate(today),
    motivo: reason,
    detalle: optionalText(200),
  });
}

/**
 * Bulk change for every active membership of a plan. `confirmado` is set only by the confirmation step of the screen,
 * so a request that skips the review is rejected on the server too.
 */
export function bulkPriceSchema(today: string) {
  return z.object({
    plan_id: z.uuid("Plan no encontrado."),
    precio: pesos("Escribe el precio en pesos, solo números."),
    vigente_desde: effectiveDate(today),
    motivo: reason,
    detalle: optionalText(200),
    actualizar_catalogo: checkbox,
    excluir: z.array(z.uuid()).default([]),
    confirmado: z.literal("si", { message: "Revisa y confirma el cambio antes de aplicarlo." }),
  });
}

export interface PricedMembership {
  id: string;
  /** Price in force today. */
  precio: number;
}

export interface BulkPriceSummary {
  /** Memberships that would change price. */
  affected: number;
  /** Included memberships that already pay the new price (skipped). */
  unchanged: number;
  excluded: number;
  /** Change in the monthly income, with each payment spread over the plan duration. */
  monthlyDelta: number;
}

/** What the bulk change would do, for the review step: who changes, who is skipped, and what it means per month. */
export function bulkPriceSummary(
  memberships: readonly PricedMembership[],
  newPrice: number,
  excluded: ReadonlySet<string>,
  durationMonths: number,
): BulkPriceSummary {
  let affected = 0;
  let unchanged = 0;
  let excludedCount = 0;
  let delta = 0;
  for (const membership of memberships) {
    if (excluded.has(membership.id)) {
      excludedCount += 1;
    } else if (membership.precio === newPrice) {
      unchanged += 1;
    } else {
      affected += 1;
      delta += newPrice - membership.precio;
    }
  }
  return { affected, unchanged, excluded: excludedCount, monthlyDelta: Math.round(delta / Math.max(1, durationMonths)) };
}
