"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/features/auth/server/session";
import { createServerSupabase } from "@/shared/supabase/server";
import { IMPORT_FIELDS, missingRequired, type ColumnMapping } from "../domain/fields";
import { hasAcceptedExtension, MAX_COLUMNS, MAX_FILE_BYTES, MAX_ROWS } from "../domain/limits";
import { validateRows, type Cell, type ImportMember } from "../domain/validate";
import { buildRejectedWorkbook, readSpreadsheet, type SheetData } from "./spreadsheet";

const NOT_ALLOWED = "Solo el administrador puede importar socios.";

export type ReadFileResult =
  | ({ ok: true; fileName: string } & SheetData)
  | { ok: false; message: string };

export async function readImportFile(formData: FormData): Promise<ReadFileResult> {
  if (!(await getAdminSession())) return { ok: false, message: NOT_ALLOWED };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Elige un archivo." };
  if (!hasAcceptedExtension(file.name)) {
    return { ok: false, message: "Formato no soportado. Usa un archivo .xlsx, .xls o .csv." };
  }
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: "El archivo supera 5 MB." };

  const sheet = formData.get("sheet");
  try {
    const data = readSpreadsheet(await file.arrayBuffer(), file.name, typeof sheet === "string" ? sheet : null);
    if (data.headers.length === 0) return { ok: false, message: "La hoja está vacía." };
    if (data.rows.length === 0) return { ok: false, message: "La hoja solo tiene encabezados, no hay socios." };
    return { ok: true, fileName: file.name.slice(0, 200), ...data };
  } catch (error) {
    console.error("[import] could not read spreadsheet", error);
    return { ok: false, message: "No se pudo leer el archivo. ¿Está protegido con contraseña o dañado?" };
  }
}

const phonesSchema = z.array(z.string().regex(/^\+57\d{10}$/)).max(MAX_ROWS);

/** Phones from the file that already belong to a member, to flag duplicates in the preview. */
export async function findExistingPhones(phones: string[]): Promise<string[]> {
  if (!(await getAdminSession())) return [];
  const parsed = phonesSchema.safeParse(phones);
  if (!parsed.success || parsed.data.length === 0) return [];

  const supabase = await createServerSupabase();
  const found: string[] = [];
  for (let i = 0; i < parsed.data.length; i += 200) {
    const { data } = await supabase.from("socios").select("telefono").in("telefono", parsed.data.slice(i, i + 200));
    found.push(...(data ?? []).map((r) => r.telefono));
  }
  return found;
}

/** documento → teléfono of the member that already has it, for the documents of the file. */
async function findDocumentOwners(supabase: Awaited<ReturnType<typeof createServerSupabase>>, documents: string[]) {
  const owners = new Map<string, string>();
  for (let i = 0; i < documents.length; i += 200) {
    const { data } = await supabase.from("socios").select("documento, telefono").in("documento", documents.slice(i, i + 200));
    for (const row of data ?? []) if (row.documento) owners.set(row.documento, row.telefono);
  }
  return owners;
}

const cellSchema = z.union([z.string().max(500), z.number(), z.boolean(), z.null()]);
const mappingSchema = z.object(
  Object.fromEntries(IMPORT_FIELDS.map((f) => [f.key, z.number().int().min(0).max(MAX_COLUMNS - 1).nullable()])) as Record<
    keyof ColumnMapping,
    z.ZodNullable<z.ZodNumber>
  >,
);
const commitSchema = z.object({
  fileName: z.string().min(1).max(200),
  rows: z.array(z.array(cellSchema).max(MAX_COLUMNS)).min(1).max(MAX_ROWS),
  mapping: mappingSchema,
  duplicates: z.enum(["omitir", "actualizar"]),
});

export type CommitInput = z.input<typeof commitSchema>;

export type CommitResult =
  | {
      ok: true;
      created: number;
      updated: number;
      skipped: number;
      rejected: number;
      /** base64 .xlsx with rejected rows, when there are any. */
      rejectedFile: string | null;
    }
  | { ok: false; message: string };

export async function commitImport(input: CommitInput): Promise<CommitResult> {
  if (!(await getAdminSession())) return { ok: false, message: NOT_ALLOWED };

  const parsed = commitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Los datos de la importación no son válidos. Vuelve a subir el archivo." };
  const { fileName, rows, mapping, duplicates } = parsed.data;
  if (missingRequired(mapping).length) return { ok: false, message: "Asigna las columnas de nombre y teléfono." };

  const supabase = await createServerSupabase();
  const { data: plans, error: plansError } = await supabase.from("planes").select("id, nombre, duracion_meses").eq("activo", true);
  if (plansError) return { ok: false, message: "No se pudo cargar el catálogo de planes." };

  // Never trust the browser's preview: validate again with the same rules.
  const validated = validateRows(rows as Cell[][], mapping, plans ?? []);

  // A document that already belongs to another member would abort the whole import, so those rows are rejected up front.
  const owners = await findDocumentOwners(
    supabase,
    validated.flatMap((r) => (r.member?.documento ? [r.member.documento] : [])),
  );
  const members: ImportMember[] = [];
  const rejectedRows: { rowNumber: number; nombre: string; telefono: string; motivo: string }[] = [];
  for (const r of validated) {
    const ownerPhone = r.member?.documento ? owners.get(r.member.documento) : undefined;
    if (r.member && (ownerPhone === undefined || ownerPhone === r.member.telefono)) members.push(r.member);
    else {
      const motivo = r.member ? "El documento ya pertenece a otro socio." : r.errors.join(" ");
      rejectedRows.push({ rowNumber: r.rowNumber, nombre: r.nombre, telefono: r.telefono, motivo });
    }
  }

  if (members.length === 0) return { ok: false, message: "No hay filas válidas para importar." };

  const { data: summary, error } = await supabase.rpc("importar_socios", {
    p_archivo: fileName,
    p_filas: members as unknown as never,
    p_duplicados: duplicates,
    p_con_error: rejectedRows.length,
  });

  if (error || !summary) {
    console.error("[import] importar_socios failed", error);
    const detail = error?.code === "23505" ? " Un documento o un ID de huella del archivo ya está asignado a otro socio." : "";
    return { ok: false, message: `No se importó nada: la carga se revirtió completa.${detail}` };
  }

  revalidatePath("/panel/socios");
  revalidatePath("/panel");

  return {
    ok: true,
    created: summary.creados,
    updated: summary.actualizados,
    skipped: summary.omitidos,
    rejected: rejectedRows.length,
    rejectedFile: rejectedRows.length ? buildRejectedWorkbook(rejectedRows).toString("base64") : null,
  };
}
