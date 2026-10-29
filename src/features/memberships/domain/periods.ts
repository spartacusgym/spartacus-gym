import { addDays } from "@/features/member-import/domain/dates";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Adds calendar months to an ISO date, clamping to the last day of the target month (Jan 31 + 1 month = Feb 28),
 * which is what Postgres does with `date + interval`. The database stays the source of truth for payments.
 */
export function addMonths(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad(month)}-${pad(Math.min(d, lastDay))}`;
}

export interface PaymentPeriod {
  desde: string;
  hasta: string;
}

export interface PaymentPeriodInput {
  /** Start date of the membership. */
  fechaInicio: string;
  /** Last day covered by the latest non-voided payment, or null when there is none yet. */
  pagadoHasta: string | null;
  duracionMeses: number;
  /** Today in Colombia (yyyy-mm-dd). */
  hoy: string;
}

/**
 * Period the next payment covers (PRD M8 rule 1): the first payment starts on the membership start date, the
 * following ones the day after the last paid period, and an overdue member starts on the day of the payment.
 * Each payment covers the plan duration in calendar months: start 10/10 → covers 10/10 to 09/11.
 */
export function computePaymentPeriod({ fechaInicio, pagadoHasta, duracionMeses, hoy }: PaymentPeriodInput): PaymentPeriod {
  let desde: string;
  if (pagadoHasta === null) desde = fechaInicio;
  else desde = addDays(pagadoHasta, 1) < hoy ? hoy : addDays(pagadoHasta, 1);
  return { desde, hasta: addDays(addMonths(desde, duracionMeses), -1) };
}

/** Next payment date: the day after the last covered day (PRD M8 rule 2). */
export function nextPaymentDate(pagadoHasta: string | null): string | null {
  return pagadoHasta === null ? null : addDays(pagadoHasta, 1);
}

/** «Hoy», «en 3 días», «hace 5 días» for a number of days until the next payment (negative when overdue). */
export function dueText(daysUntilPayment: number | null): string | null {
  if (daysUntilPayment === null) return null;
  if (daysUntilPayment === 0) return "hoy";
  const days = Math.abs(daysUntilPayment);
  const unit = days === 1 ? "día" : "días";
  return daysUntilPayment > 0 ? `en ${days} ${unit}` : `hace ${days} ${unit}`;
}

/** First and last day of the month containing `today` (yyyy-mm-dd), for monthly figures. */
export function monthRange(today: string): { from: string; to: string } {
  const [y, m] = today.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(last)}` };
}
