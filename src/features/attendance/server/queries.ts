import "server-only";
import type { AsistenciaResumenRow, AsistenciaRow, IngresoHoyRow } from "@/shared/supabase/database.types";
import { createServerSupabase } from "@/shared/supabase/server";

/** Latest ingresses of a member, newest first. Empty when there is no attendance data yet. */
export async function listRecentCheckIns(memberId: string, limit = 10): Promise<AsistenciaRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("asistencias")
    .select("id, socio_id, fecha_hora, fecha, origen")
    .eq("socio_id", memberId)
    .order("fecha_hora", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`No se pudo cargar la asistencia: ${error.message}`);
  return data ?? [];
}

/** Week, month and total counts for a member, or null when there is no attendance data (shown as «Sin datos de asistencia»). */
export async function getAttendanceSummary(memberId: string): Promise<AsistenciaResumenRow | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("asistencia_resumen").select("*").eq("socio_id", memberId).maybeSingle();
  if (error) throw new Error(`No se pudo cargar el resumen de asistencia: ${error.message}`);
  return data;
}

export interface TodayCheckIns {
  total: number;
  /** Newest first, capped at `limit`. */
  latest: IngresoHoyRow[];
}

/** Today's ingresses (Colombia time) for the dashboard. */
export async function listTodayCheckIns(limit = 15): Promise<TodayCheckIns> {
  const supabase = await createServerSupabase();
  const { data, count, error } = await supabase
    .from("ingresos_hoy")
    .select("*", { count: "exact" })
    .order("fecha_hora", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`No se pudieron cargar los ingresos de hoy: ${error.message}`);
  return { total: count ?? data?.length ?? 0, latest: data ?? [] };
}
