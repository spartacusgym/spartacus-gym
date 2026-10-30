import { fold } from "@/features/members/domain/normalize";

export const IMPORT_FIELDS = [
  { key: "nombre", label: "Nombre", required: true, example: "Juan Pérez", synonyms: ["nombre completo", "nombres", "socio", "cliente", "nombre y apellido", "nombres y apellidos"] },
  { key: "telefono", label: "Teléfono", required: true, example: "3001234567", synonyms: ["celular", "cel", "movil", "whatsapp", "telefono celular", "numero", "contacto", "tel"] },
  {
    key: "documento",
    label: "Documento",
    required: false,
    example: "1032456789",
    synonyms: [
      "cedula",
      "cc",
      "c c",
      "identificacion",
      "documento de identidad",
      "numero de documento",
      "no documento",
      "n documento",
      "nro documento",
      "numero de cedula",
      "cedula de ciudadania",
      "doc",
      "id",
    ],
  },
  { key: "rh", label: "RH", required: false, example: "O+", synonyms: ["tipo de sangre", "grupo sanguineo", "sangre", "rh sanguineo", "grupo rh"] },
  { key: "eps", label: "EPS", required: false, example: "Sura", synonyms: ["salud", "entidad de salud", "aseguradora"] },
  { key: "edad", label: "Edad", required: false, example: "28", synonyms: ["anos", "edad anos"] },
  { key: "peso_kg", label: "Peso (kg)", required: false, example: "72,5", synonyms: ["peso", "peso kg", "kg", "peso actual"] },
  { key: "plan", label: "Plan", required: false, example: "Plan Full", synonyms: ["membresia", "tipo de plan", "plan actual", "mensualidad"] },
  { key: "fecha_inicio", label: "Fecha de inicio", required: false, example: "01/10/2026", synonyms: ["inicio", "fecha inicio", "desde", "fecha de pago", "fecha pago", "ultimo pago"] },
  { key: "fecha_vencimiento", label: "Fecha de vencimiento", required: false, example: "31/10/2026", synonyms: ["vencimiento", "vence", "fecha vence", "hasta", "fecha fin", "fecha de corte"] },
  { key: "id_huella", label: "ID huella", required: false, example: "105", synonyms: ["huella", "id huellero", "codigo huella", "numero huella"] },
  { key: "convenio", label: "Convenio", required: false, example: "no", synonyms: ["gran caldas", "es convenio"] },
  { key: "autoriza_datos", label: "Autoriza datos", required: false, example: "sí", synonyms: ["autorizacion", "autorizacion datos", "habeas data", "tratamiento de datos"] },
  { key: "autoriza_whatsapp", label: "Autoriza WhatsApp", required: false, example: "sí", synonyms: ["acepta whatsapp", "mensajes", "autoriza mensajes"] },
  { key: "notas", label: "Notas", required: false, example: "", synonyms: ["observaciones", "comentarios", "nota"] },
] as const;

export type ImportFieldKey = (typeof IMPORT_FIELDS)[number]["key"];

/** Column index in the sheet for each field, or null when the field is not in the file. */
export type ColumnMapping = Record<ImportFieldKey, number | null>;

function headerKey(header: string): string {
  return fold(header).replace(/[_\-.()/:]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Guesses which column holds each field from the header row: exact template key first, then label and
 * synonyms. Each column is used at most once.
 */
export function autoMapColumns(headers: string[]): ColumnMapping {
  const normalized = headers.map((h) => headerKey(String(h ?? "")));
  const used = new Set<number>();
  const mapping = Object.fromEntries(IMPORT_FIELDS.map((f) => [f.key, null])) as ColumnMapping;

  const passes: ((field: (typeof IMPORT_FIELDS)[number]) => string[])[] = [
    (f) => [headerKey(f.key)],
    (f) => [headerKey(f.label)],
    (f) => f.synonyms.map(headerKey),
  ];

  for (const candidatesFor of passes) {
    for (const field of IMPORT_FIELDS) {
      if (mapping[field.key] !== null) continue;
      const candidates = candidatesFor(field);
      const index = normalized.findIndex((h, i) => !used.has(i) && h !== "" && candidates.includes(h));
      if (index >= 0) {
        mapping[field.key] = index;
        used.add(index);
      }
    }
  }
  return mapping;
}

export function missingRequired(mapping: ColumnMapping): ImportFieldKey[] {
  return IMPORT_FIELDS.filter((f) => f.required && mapping[f.key] === null).map((f) => f.key);
}
