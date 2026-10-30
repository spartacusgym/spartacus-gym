const TZ = "America/Bogota";

const copFormatter = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

export function formatCOP(value: number): string {
  return copFormatter.format(value);
}

/** Formats an ISO date (yyyy-mm-dd) as dd/mm/aaaa without shifting it through the local time zone. */
export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const [y, m, d] = isoDate.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

const longDateFormatter = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-11-10" → "10 de noviembre de 2026". Formats in UTC so the day never shifts with the local time zone. */
export function formatLongDate(isoDate: string): string {
  return longDateFormatter.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: TZ }).format(new Date(iso));
}

/** Time of day in Colombia, e.g. "5:42 a. m.". */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: TZ }).format(new Date(iso));
}

/** +573001234567 → 300 123 4567 */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/^\+57/, "");
  return digits.length === 10 ? `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}` : phone;
}

/** Today's date in Colombia as yyyy-mm-dd. */
export function todayInBogota(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
}
