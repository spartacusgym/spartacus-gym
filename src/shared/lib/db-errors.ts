import type { PostgrestError } from "@supabase/supabase-js";

/** Maps the Postgres errors users can actually cause to a Spanish message; anything else is generic. */
export function dbErrorMessage(error: PostgrestError | null, fallback = "No se pudo guardar. Intenta de nuevo."): string {
  if (!error) return fallback;
  if (error.code === "23505") {
    if (error.message.includes("telefono")) return "Ya existe un socio con ese teléfono.";
    if (error.message.includes("documento")) return "Ese documento ya pertenece a otro socio.";
    if (error.message.includes("id_huella")) return "Ese ID de huella ya está asignado a otro socio.";
    if (error.message.includes("planes_nombre_key")) return "Ya existe un plan con ese nombre.";
    if (error.message.includes("membresias_una_activa")) return "El socio ya tiene una membresía activa. Cancélala primero.";
    return "Ese registro ya existe.";
  }
  if (error.code === "42501" || error.code === "P0001") return error.message;
  return fallback;
}
