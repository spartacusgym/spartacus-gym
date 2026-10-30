import "server-only";
import { createAdminSupabase } from "@/shared/supabase/admin";

/**
 * Email of the account that owns a username, or null when no account does. It runs with the service role, only on the
 * server and only from the sign-in action: nothing exposes usernames or emails to the browser, and the caller answers
 * "unknown username" exactly like "wrong password".
 */
export async function emailForUsername(username: string): Promise<string | null> {
  const admin = createAdminSupabase();
  const { data: profile, error } = await admin.from("perfiles").select("id").eq("usuario", username).maybeSingle();
  if (error) throw new Error(`No se pudo buscar el usuario: ${error.message}`);
  if (!profile) return null;

  const { data, error: authError } = await admin.auth.admin.getUserById(profile.id);
  if (authError) throw new Error(`No se pudo leer la cuenta: ${authError.message}`);
  return data.user?.email ?? null;
}
