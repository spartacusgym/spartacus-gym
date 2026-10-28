import type { PostgrestError } from "@supabase/supabase-js";

/** Maps the Postgres errors users can actually cause to a Spanish message; anything else is generic. */
export function dbErrorMessage(error: PostgrestError | null, fallback = "No se pudo guardar. Intenta de nuevo."): string {
  if (!error) return fallback;
  if (error.code === "23505") {
    if (error.message.includes("telefono")) return "Ya existe un socio con ese teléfono.";
    if (error.message.includes("id_huella")) return "Ese ID de huella ya está asignado a otro socio.";
    return "Ese registro ya existe.";
  }
  if (error.code === "42501" || error.code === "P0001") return error.message;
  return fallback;
}
