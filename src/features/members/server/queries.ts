import "server-only";
import { INACTIVITY_DAYS, lastVisitBefore } from "@/features/attendance/domain/summary";
import { todayInBogota } from "@/shared/lib/format";
import type { SocioEstadoRow } from "@/shared/supabase/database.types";
import { createServerSupabase } from "@/shared/supabase/server";
import type { MemberSort } from "../domain/list-options";
import type { StatusFilter } from "../domain/status";

export interface MemberListParams {
  q?: string;
  status: StatusFilter;
  sort?: MemberSort;
  /** Only members with an active membership whose last recorded visit is 7+ days old. Members without attendance data never match. */
  away?: boolean;
}

/** Escapes PostgREST filter syntax characters in a user search term. */
function searchTerm(q: string): string {
  return q.replace(/[,()*%\\]/g, " ").trim();
}

export async function listMembers({ q, status, sort = "nombre", away = false }: MemberListParams): Promise<SocioEstadoRow[]> {
  const supabase = await createServerSupabase();
  let query = supabase.from("socios_estado").select("*");

  // Members without attendance data go last in both visit orders: «Sin datos» is not «hace mucho».
  if (sort === "nombre") query = query.order("nombre");
  else query = query.order("ultima_asistencia", { ascending: sort === "visita_antigua", nullsFirst: false }).order("nombre");
  query = query.limit(500);

  if (away) {
    query = query
      .not("membresia_id", "is", null)
      .not("ultima_asistencia", "is", null)
      .lt("ultima_asistencia", lastVisitBefore(todayInBogota(), INACTIVITY_DAYS));
  }

  if (status === "inactivos") query = query.eq("activo", false);
  else if (status === "sin_documento") query = query.eq("activo", true).is("documento", null);
  else {
    query = query.eq("activo", true);
    if (status !== "todos") query = query.eq("estado", status);
  }

  const term = q ? searchTerm(q) : "";
  if (term) {
    const digits = term.replace(/\D/g, "");
    // Long digit strings can be a phone or an ID; short ones are phone fragments.
    if (digits.length >= 5) query = query.or(`telefono.ilike.%${digits}%,documento.ilike.%${digits}%`);
    else if (digits.length >= 3) query = query.ilike("telefono", `%${digits}%`);
    else query = query.ilike("nombre", `%${term}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(`No se pudieron cargar los socios: ${error.message}`);
  return data ?? [];
}

export async function getMember(id: string): Promise<SocioEstadoRow | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("socios_estado").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`No se pudo cargar el socio: ${error.message}`);
  return data;
}

export async function getWeightHistory(memberId: string) {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("medidas")
    .select("id, peso_kg, fecha")
    .eq("socio_id", memberId)
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false })
    .limit(12);
  return data ?? [];
}

export interface MemberCounts {
  total: number;
  al_dia: number;
  por_vencer: number;
  vencido: number;
  pendiente_pago: number;
  sin_membresia: number;
  /** Active members without a document: they cannot register their own entry. */
  sin_documento: number;
}

export async function getMemberCounts(): Promise<MemberCounts> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("socios_estado").select("estado, documento").eq("activo", true);
  if (error) throw new Error(`No se pudieron contar los socios: ${error.message}`);
  const counts: MemberCounts = { total: 0, al_dia: 0, por_vencer: 0, vencido: 0, pendiente_pago: 0, sin_membresia: 0, sin_documento: 0 };
  for (const row of data ?? []) {
    counts.total += 1;
    counts[row.estado] += 1;
    if (!row.documento) counts.sin_documento += 1;
  }
  return counts;
}
