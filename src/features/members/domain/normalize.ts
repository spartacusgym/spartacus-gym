/**
 * Normalization shared by the member form and the spreadsheet importer, so a value typed by hand and the
 * same value coming from Excel end up identical in the database.
 */

export const RH_VALUES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type Rh = (typeof RH_VALUES)[number];

/** Accepts 3001234567, 300 123 4567, 300-123-4567, +57 300…, 57300…, 0057300… → +573001234567. */
export function normalizePhone(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  let digits = String(raw).replace(/\D/g, "");
  if (digits.startsWith("0057")) digits = digits.slice(4);
  else if (digits.length === 12 && digits.startsWith("57")) digits = digits.slice(2);
  return digits.length === 10 ? `+57${digits}` : null;
}

/** National ID: digits only, 5 to 12 of them. "1.234.567" and "1 234 567" → "1234567". */
export const DOCUMENT_PATTERN = /^[0-9]{5,12}$/;

export function normalizeDocument(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const digits = String(raw).replace(/[\s.,-]/g, "");
  return DOCUMENT_PATTERN.test(digits) ? digits : null;
}

/** Strips accents and lowercases: "Tipo de Sangre" → "tipo de sangre". */
export function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/** "O positivo", "o+", "0+", "AB NEG", "A -" → canonical RH, or null when it cannot be understood. */
export function normalizeRh(raw: unknown): Rh | null {
  if (raw === null || raw === undefined) return null;
  let text = fold(String(raw)).replace(/\s/g, "");
  if (!text) return null;
  text = text.replace(/^0/, "o").replace(/positivo|pos$/, "+").replace(/negativo|neg$/, "-");
  const candidate = text.toUpperCase();
  return (RH_VALUES as readonly string[]).includes(candidate) ? (candidate as Rh) : null;
}

/** "sí", "si", "x", "1", "true", "yes" → true; "no", "0", "false", "" → false; anything else → null. */
export function parseYesNo(raw: unknown): boolean | null {
  if (typeof raw === "boolean") return raw;
  if (raw === null || raw === undefined) return null;
  const text = fold(String(raw));
  if (["si", "s", "x", "1", "true", "yes", "verdadero", "autoriza"].includes(text)) return true;
  if (["no", "n", "0", "false", "falso", ""].includes(text)) return false;
  return null;
}

/** Accepts numbers and strings with comma or dot decimals: "72,5" → 72.5. */
export function parseDecimal(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim().replace(/\s*kg$/i, "").replace(",", ".");
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/** Collapses inner whitespace and capitalizes each word: "  juan   PÉREZ " → "Juan Pérez". */
export function normalizeName(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("es-CO")
    .replace(/(^|\s|-)(\p{L})/gu, (_m, sep: string, letter: string) => sep + letter.toLocaleUpperCase("es-CO"));
}

export function emptyToNull(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  return text ? text : null;
}
