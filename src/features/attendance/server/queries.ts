import "server-only";
import type { AsistenciaRow } from "@/shared/supabase/database.types";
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
