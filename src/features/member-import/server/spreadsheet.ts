import "server-only";
import * as XLSX from "@e965/xlsx";
import type { Cell } from "../domain/validate";
import { IMPORT_FIELDS } from "../domain/fields";
import { MAX_COLUMNS, MAX_ROWS } from "../domain/limits";

export interface SheetData {
  sheetNames: string[];
  sheetName: string;
  headers: string[];
  rows: Cell[][];
  truncated: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** SheetJS builds date cells at local midnight of the Excel value; read them back with local getters. */
function toCell(value: unknown): Cell {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  if (typeof value === "string") {
    const text = value.trim();
    return text === "" ? null : text.slice(0, 500);
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  return String(value).slice(0, 500);
}

/**
 * Reads .xlsx, .xls (BIFF) and .csv into plain cells. Formulas, styles and macros are ignored: only cached
 * values are read. The first non-empty row is taken as headers.
 */
export function readSpreadsheet(data: ArrayBuffer, fileName: string, preferredSheet?: string | null): SheetData {
  const isCsv = fileName.toLowerCase().endsWith(".csv");
  const workbook = XLSX.read(new Uint8Array(data), {
    type: "array",
    // CSV: keep text as typed. Otherwise SheetJS reads 01/10/2026 as a US date (10 January).
    raw: isCsv,
    cellDates: true,
    cellFormula: false,
    cellHTML: false,
    cellStyles: false,
    bookVBA: false,
    sheetRows: MAX_ROWS + 50, // header plus a margin for blank rows; the rest is not even parsed
  });

  const sheetNames = workbook.SheetNames;
  const sheetName = preferredSheet && sheetNames.includes(preferredSheet) ? preferredSheet : sheetNames[0];
  const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
  if (!sheet) return { sheetNames, sheetName: sheetName ?? "", headers: [], rows: [], truncated: false };

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: null, blankrows: false });
  const headerIndex = matrix.findIndex((row) => row.some((c) => toCell(c) !== null));
  if (headerIndex < 0) return { sheetNames, sheetName, headers: [], rows: [], truncated: false };

  const width = Math.min(
    MAX_COLUMNS,
    matrix.reduce((max, row) => Math.max(max, row.length), 0),
  );
  const headers = Array.from({ length: width }, (_, i) => {
    const value = toCell(matrix[headerIndex][i]);
    return value === null ? `Columna ${i + 1}` : String(value);
  });

  const body = matrix.slice(headerIndex + 1);
  const rows = body.slice(0, MAX_ROWS).map((row) => Array.from({ length: width }, (_, i) => toCell(row[i])));
  return { sheetNames, sheetName, headers, rows, truncated: body.length > MAX_ROWS };
}

function toBuffer(workbook: XLSX.WorkBook): Buffer {
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx", compression: true }) as Buffer;
}

/** Downloadable template: a "Socios" sheet with the expected headers and examples, plus instructions. */
export function buildTemplate(planNames: string[]): Buffer {
  const workbook = XLSX.utils.book_new();
  const headers = IMPORT_FIELDS.map((f) => f.key);
  const example = IMPORT_FIELDS.map((f) => f.example);
  const example2 = ["María López", "310 555 1234", "52987654", "A+", "Nueva EPS", "34", "61", "", "", "", "", "no", "sí", "no", ""];
  const members = XLSX.utils.aoa_to_sheet([headers, example, example2]);
  members["!cols"] = headers.map((h) => ({ wch: Math.max(14, h.length + 4) }));
  XLSX.utils.book_append_sheet(workbook, members, "Socios");

  const instructions = XLSX.utils.aoa_to_sheet([
    ["Plantilla de socios · Spartacus Gym"],
    [],
    ["Columna", "Obligatoria", "Qué escribir"],
    ["nombre", "Sí", "Nombre completo del socio"],
    ["telefono", "Sí", "Celular de 10 dígitos (acepta +57, espacios y guiones). No se repite entre socios."],
    ["documento", "No", "Cédula o documento, solo números (5 a 12 dígitos; acepta puntos). Con él el socio registra su ingreso en la entrada. No se repite entre socios."],
    ["rh", "No", "A+, A-, B+, B-, AB+, AB-, O+ u O- (también «O positivo»)"],
    ["eps", "No", "Nombre de la EPS"],
    ["edad", "No", "Años, entre 10 y 100"],
    ["peso_kg", "No", "Peso en kilos; acepta coma decimal (72,5)"],
    ["plan", "No", `Uno de: ${planNames.join(" · ")}`],
    ["fecha_inicio", "No", "dd/mm/aaaa. Si hay plan y falta el vencimiento, se calcula con la duración del plan"],
    ["fecha_vencimiento", "No", "dd/mm/aaaa. Último día pagado: de ahí se calcula el próximo pago"],
    ["id_huella", "No", "Número del socio en el huellero"],
    ["convenio", "No", "sí / no (Convenio Gran Caldas)"],
    ["autoriza_datos", "No", "sí / no: autorizó el tratamiento de datos sensibles (Ley 1581)"],
    ["autoriza_whatsapp", "No", "sí / no: acepta recibir mensajes por WhatsApp"],
    ["notas", "No", "Observaciones libres (máx. 500 caracteres)"],
    [],
    ["Borra las filas de ejemplo antes de importar. Los encabezados pueden tener otros nombres: el importador te deja asignarlos."],
  ]);
  instructions["!cols"] = [{ wch: 20 }, { wch: 12 }, { wch: 90 }];
  XLSX.utils.book_append_sheet(workbook, instructions, "Instrucciones");

  return toBuffer(workbook);
}

export interface RejectedRow {
  rowNumber: number;
  nombre: string;
  telefono: string;
  motivo: string;
}

/** Excel with the rows that were not imported and why, to fix and import again. */
export function buildRejectedWorkbook(rows: RejectedRow[]): Buffer {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ["fila_original", "nombre", "telefono", "motivo"],
    ...rows.map((r) => [r.rowNumber, r.nombre, r.telefono, r.motivo]),
  ]);
  sheet["!cols"] = [{ wch: 14 }, { wch: 30 }, { wch: 18 }, { wch: 80 }];
  XLSX.utils.book_append_sheet(workbook, sheet, "No importados");
  return toBuffer(workbook);
}
