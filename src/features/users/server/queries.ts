import "server-only";
import { createAdminSupabase } from "@/shared/supabase/admin";
import { createServerSupabase } from "@/shared/supabase/server";
import type { RolUsuario } from "@/shared/supabase/database.types";

export interface StaffMember {
  id: string;
  nombre: string;
  email: string;
  /** Optional login username. */
  usuario: string | null;
  rol: RolUsuario;
  activo: boolean;
  ultimoIngreso: string | null;
}

/** Profiles come through RLS (admin sees all); emails and last sign-in come from Auth. */
export async function listStaff(): Promise<StaffMember[]> {
  const supabase = await createServerSupabase();
  const { data: profiles, error } = await supabase.from("perfiles").select("id, nombre, usuario, rol, activo").order("nombre");
  if (error) throw new Error(`No se pudieron cargar los usuarios: ${error.message}`);

  const { data: authData } = await createAdminSupabase().auth.admin.listUsers({ perPage: 200 });
  const byId = new Map((authData?.users ?? []).map((u) => [u.id, u]));

  return (profiles ?? []).map((p) => ({
    ...p,
    email: byId.get(p.id)?.email ?? "—",
    ultimoIngreso: byId.get(p.id)?.last_sign_in_at ?? null,
  }));
}
