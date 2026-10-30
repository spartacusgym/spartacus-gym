import {
  emptyToNull,
  fold,
  normalizeDocument,
  normalizeName,
  normalizePhone,
  normalizeRh,
  parseDecimal,
  parseYesNo,
} from "@/features/members/domain/normalize";
import { addMonths } from "@/features/memberships/domain/periods";
import { addDays, parseSheetDate } from "./dates";
import type { ColumnMapping, ImportFieldKey } from "./fields";

export type Cell = string | number | boolean | null;

export interface PlanOption {
  id: string;
  nombre: string;
  duracion_meses: number;
}

/** A row ready for importar_socios(). Keys match the SQL function's contract. */
export interface ImportMember {
  nombre: string;
  telefono: string;
  documento: string | null;
  rh: string | null;
  eps: string | null;
  edad: number | null;
  peso_kg: number | null;
  convenio: boolean;
  id_huella: string | null;
  notas: string | null;
  autoriza_datos: boolean;
  autoriza_whatsapp: boolean;
  plan_id: string | null;
  fecha_inicio: string | null;
  fecha_vencimiento: string | null;
}

export type RowStatus = "ready" | "warning" | "error";

export interface ValidatedRow {
  /** 1-based row number as the user sees it in Excel (header is row 1). */
  rowNumber: number;
  status: RowStatus;
  errors: string[];
  warnings: string[];
  member: ImportMember | null;
  /** Display values for the preview table. */
  nombre: string;
  telefono: string;
  planNombre: string | null;
}

function cellOf(row: Cell[], mapping: ColumnMapping, key: ImportFieldKey): Cell {
  const index = mapping[key];
  return index === null ? null : (row[index] ?? null);
}

/** Exact name match (ignoring case and accents), then a unique partial match ("full" → "Plan Full"). */
export function matchPlan(raw: unknown, plans: PlanOption[]): PlanOption | null {
  const text = emptyToNull(raw);
  if (!text) return null;
  const wanted = fold(text);
  const exact = plans.find((p) => fold(p.nombre) === wanted);
  if (exact) return exact;
  const partial = plans.filter((p) => fold(p.nombre).includes(wanted) || wanted.includes(fold(p.nombre)));
  return partial.length === 1 ? partial[0] : null;
}

function isBlankRow(row: Cell[]): boolean {
  return row.every((c) => c === null || String(c).trim() === "");
}

/**
 * Validates and normalizes every data row. Pure and deterministic: runs in the browser for the live preview and
 * again on the server before writing, so the client is never trusted.
 */
export function validateRows(rows: Cell[][], mapping: ColumnMapping, plans: PlanOption[]): ValidatedRow[] {
  const seenPhones = new Map<string, number>();
  const seenDocuments = new Map<string, number>();
  const result: ValidatedRow[] = [];

  rows.forEach((row, index) => {
    if (isBlankRow(row)) return;
    const rowNumber = index + 2;
    const errors: string[] = [];
    const warnings: string[] = [];
    const get = (key: ImportFieldKey) => cellOf(row, mapping, key);

    const rawName = emptyToNull(get("nombre"));
    const nombre = rawName ? normalizeName(rawName) : "";
    if (nombre.length < 2) errors.push("Falta el nombre.");
    else if (nombre.length > 120) errors.push("El nombre supera 120 caracteres.");

    const rawPhone = emptyToNull(get("telefono"));
    const telefono = normalizePhone(rawPhone);
    if (!rawPhone) errors.push("Falta el teléfono.");
    else if (!telefono) errors.push(`Teléfono inválido «${rawPhone}»: debe tener 10 dígitos.`);
    else if (seenPhones.has(telefono)) errors.push(`Teléfono repetido: ya aparece en la fila ${seenPhones.get(telefono)}.`);
    else seenPhones.set(telefono, rowNumber);

    // The document is how the member registers their own entry, so a repeated one is an error; a malformed one is
    // dropped with a warning (the member still gets created and recepción can complete it later).
    const rawDocument = emptyToNull(get("documento"));
    let documento: string | null = null;
    if (rawDocument) {
      documento = normalizeDocument(rawDocument);
      if (!documento) warnings.push(`Documento «${rawDocument}» no válido (solo números, de 5 a 12 dígitos); se omite.`);
      else if (seenDocuments.has(documento)) {
        errors.push(`Documento repetido: ya aparece en la fila ${seenDocuments.get(documento)}.`);
        documento = null;
      } else seenDocuments.set(documento, rowNumber);
    }

    const rawRh = emptyToNull(get("rh"));
    const rh = normalizeRh(rawRh);
    if (rawRh && !rh) warnings.push(`RH «${rawRh}» no reconocido; se omite.`);

    const rawAge = emptyToNull(get("edad"));
    let edad: number | null = null;
    if (rawAge) {
      const n = parseDecimal(rawAge);
      if (n !== null && Number.isInteger(n) && n >= 10 && n <= 100) edad = n;
      else warnings.push(`Edad «${rawAge}» fuera de rango; se omite.`);
    }

    const rawWeight = emptyToNull(get("peso_kg"));
    let peso: number | null = null;
    if (rawWeight) {
      const n = parseDecimal(rawWeight);
      if (n !== null && n > 20 && n < 350) peso = Math.round(n * 100) / 100;
      else warnings.push(`Peso «${rawWeight}» no válido; se omite.`);
    }

    const yesNo = (key: ImportFieldKey, label: string) => {
      const raw = get(key);
      if (typeof raw !== "boolean" && emptyToNull(raw) === null) return false;
      const value = parseYesNo(raw);
      if (value === null) {
        warnings.push(`${label} «${raw}» no es sí/no; se toma como no.`);
        return false;
      }
      return value;
    };

    const rawPlan = emptyToNull(get("plan"));
    const plan = matchPlan(rawPlan, plans);
    if (rawPlan && !plan) warnings.push(`Plan «${rawPlan}» no existe en el catálogo; se crea sin membresía.`);

    const rawStart = get("fecha_inicio");
    const rawEnd = get("fecha_vencimiento");
    let inicio = parseSheetDate(rawStart);
    let vence = parseSheetDate(rawEnd);
    if (emptyToNull(rawStart) && !inicio) warnings.push(`Fecha de inicio «${rawStart}» no válida (usa dd/mm/aaaa).`);
    if (emptyToNull(rawEnd) && !vence) warnings.push(`Fecha de vencimiento «${rawEnd}» no válida (usa dd/mm/aaaa).`);

    // The expiry is the last day covered by payment: start 10/10 with a 1-month plan → 09/11 (PRD M8 rule 1).
    if (plan && inicio && !vence) vence = addDays(addMonths(inicio, plan.duracion_meses), -1);
    if (plan && vence && !inicio) inicio = addMonths(addDays(vence, 1), -plan.duracion_meses);
    if (inicio && vence && vence < inicio) {
      warnings.push("La fecha de vencimiento es anterior a la de inicio; se crea sin membresía.");
      inicio = vence = null;
    }
    if (plan && !vence) warnings.push("El plan no trae fechas; se crea sin membresía.");
    if (!plan && !rawPlan && (inicio || vence)) warnings.push("Hay fechas pero no plan; se crea sin membresía.");
    const withMembership = Boolean(plan && vence);

    const idHuella = emptyToNull(get("id_huella"));
    const notas = emptyToNull(get("notas"));
    const eps = emptyToNull(get("eps"));

    const member: ImportMember | null =
      errors.length === 0 && telefono
        ? {
            nombre,
            telefono,
            documento,
            rh,
            eps: eps ? eps.slice(0, 80) : null,
            edad,
            peso_kg: peso,
            convenio: yesNo("convenio", "Convenio"),
            id_huella: idHuella ? idHuella.slice(0, 40) : null,
            notas: notas ? notas.slice(0, 500) : null,
            autoriza_datos: yesNo("autoriza_datos", "Autoriza datos"),
            autoriza_whatsapp: yesNo("autoriza_whatsapp", "Autoriza WhatsApp"),
            plan_id: withMembership ? plan!.id : null,
            fecha_inicio: withMembership ? inicio : null,
            fecha_vencimiento: withMembership ? vence : null,
          }
        : null;

    result.push({
      rowNumber,
      status: errors.length ? "error" : warnings.length ? "warning" : "ready",
      errors,
      warnings,
      member,
      nombre: nombre || String(get("nombre") ?? ""),
      telefono: telefono ?? String(rawPhone ?? ""),
      planNombre: plan?.nombre ?? rawPlan,
    });
  });

  return result;
}

export function summarize(rows: ValidatedRow[]) {
  return {
    total: rows.length,
    ready: rows.filter((r) => r.status === "ready").length,
    warning: rows.filter((r) => r.status === "warning").length,
    error: rows.filter((r) => r.status === "error").length,
  };
}
