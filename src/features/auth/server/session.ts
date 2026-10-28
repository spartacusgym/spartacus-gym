import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createServerSupabase } from "@/shared/supabase/server";
import { canAccess, HOME_PATH, SIGN_IN_PATH, type Role } from "../domain/route-access";

export interface Session {
  userId: string;
  email: string;
  name: string;
  role: Role;
}

/**
 * Data Access Layer entry point: the verified user and their active staff profile. A user without an active
 * profile (deactivated or never set up) has no session. Cached per request.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createServerSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("perfiles")
    .select("nombre, rol, activo")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[session] could not load the profile", error);
    throw new Error("No se pudo cargar la sesión");
  }
  if (!profile?.activo) return null;

  return { userId: user.id, email: user.email ?? "", name: profile.nombre, role: profile.rol };
});

/** Page guard: signed in, active, and allowed on this route. */
export async function requirePageAccess(pathname: string): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(SIGN_IN_PATH);
  if (!canAccess(session.role, pathname)) redirect(HOME_PATH);
  return session;
}

/** Server Action guard for admin-only operations (re-checked on every call). */
export async function getAdminSession(): Promise<Session | null> {
  const session = await getSession();
  return session?.role === "admin" ? session : null;
}

/** Server Action guard for any active staff member. */
export async function getStaffSession(): Promise<Session | null> {
  return getSession();
}
