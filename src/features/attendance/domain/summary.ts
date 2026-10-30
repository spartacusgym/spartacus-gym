import { todayInBogota } from "@/shared/lib/format";
import type { PlanFrecuencia } from "@/shared/supabase/database.types";

/** Days without a visit after which a member who does come to the gym is flagged as «sin venir». */
export const INACTIVITY_DAYS = 7;

const DAY_MS = 86_400_000;

function utcMidnight(isoDate: string): number {
  return Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`);
}

/** Whole calendar days in Colombia between a check-in and today (0 = today, so a late-night visit never shifts a day). */
export function daysSinceVisit(visitIso: string, today: string): number {
  return Math.round((utcMidnight(today) - utcMidnight(todayInBogota(new Date(visitIso)))) / DAY_MS);
}

/** «hoy», «ayer», «hace 3 días», «hace 2 meses». */
export function relativeVisitText(days: number): string {
  if (days <= 0) return "hoy";
  if (days === 1) return "ayer";
  if (days < 60) return `hace ${days} días`;
  return `hace ${Math.floor(days / 30)} meses`;
}

/**
 * Instant before which a last visit means «sin venir hace {days}+ días»: the start (Colombia time) of the day
 * `days - 1` days back. A visit on that day or later is at most `days - 1` days old. Colombia has no daylight saving time.
 */
export function lastVisitBefore(today: string, days: number = INACTIVITY_DAYS): string {
  const start = new Date(utcMidnight(today) - (days - 1) * DAY_MS);
  return `${start.toISOString().slice(0, 10)}T00:00:00-05:00`;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

interface PlanLimit {
  frecuencia: PlanFrecuencia;
  dias_por_semana: number | null;
}

/** «Esta semana: 2 de 3 días» for plans by days per week; «Esta semana: 2 días» when the plan has no weekly limit. */
export function weekLabel(daysUsed: number, plan: PlanLimit | null | undefined): string {
  if (plan?.frecuencia === "dias_por_semana" && plan.dias_por_semana) return `Esta semana: ${daysUsed} de ${plural(plan.dias_por_semana, "día", "días")}`;
  return `Esta semana: ${plural(daysUsed, "día", "días")}`;
}

export function monthLabel(count: number): string {
  return `Este mes: ${plural(count, "ingreso", "ingresos")}`;
}

export function totalLabel(count: number): string {
  return `Total: ${plural(count, "ingreso", "ingresos")}`;
}
