import "server-only";
import { createServerSupabase } from "@/shared/supabase/server";

/** Welcome message template for the admin to edit; null when the row is missing. */
export async function getWelcomeTemplate(): Promise<string | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("plantillas_mensaje").select("texto").eq("tipo", "bienvenida").maybeSingle();
  if (error) throw new Error(`No se pudo cargar la plantilla de bienvenida: ${error.message}`);
  return data?.texto ?? null;
}
