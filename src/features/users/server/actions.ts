"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/features/auth/server/session";
import { echoValues, type ActionState } from "@/shared/lib/action-state";
import { dbErrorMessage } from "@/shared/lib/db-errors";
import { createAdminSupabase } from "@/shared/supabase/admin";
import { createServerSupabase } from "@/shared/supabase/server";
import { createStaffSchema, resetPasswordSchema } from "../domain/schemas";

const NOT_ALLOWED: ActionState = { status: "error", message: "Solo el administrador gestiona usuarios." };

export async function createStaff(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getAdminSession())) return NOT_ALLOWED;

  const parsed = createStaffSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values: echoValues(formData),
    };
  }
  const { nombre, email, rol, password } = parsed.data;

  const admin = createAdminSupabase();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nombre },
  });
  if (error || !data.user) {
    const taken = error?.code === "email_exists" || error?.message?.toLowerCase().includes("already");
    return {
      status: "error",
      message: taken ? "Ya existe un usuario con ese correo." : "No se pudo crear el usuario.",
      values: echoValues(formData),
    };
  }

  const { error: profileError } = await admin.from("perfiles").insert({ id: data.user.id, nombre, rol });
  if (profileError) {
    // Do not leave an Auth user without profile behind.
    await admin.auth.admin.deleteUser(data.user.id);
    return { status: "error", message: "No se pudo crear el perfil del usuario." };
  }

  revalidatePath("/panel/usuarios");
  return { status: "success", message: `Usuario ${nombre} creado. Compártele su correo y contraseña.` };
}

export async function setStaffActive(id: string, active: boolean): Promise<ActionState> {
  const session = await getAdminSession();
  if (!session) return NOT_ALLOWED;
  if (!z.uuid().safeParse(id).success) return { status: "error", message: "Usuario no encontrado." };
  if (id === session.userId) return { status: "error", message: "No puedes desactivarte a ti mismo." };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("perfiles").update({ activo: active }).eq("id", id);
  if (error) return { status: "error", message: dbErrorMessage(error) };

  // Block (or unblock) sign-in in Auth too. The profile flag already locks them out of every page and RLS policy.
  await createAdminSupabase()
    .auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" })
    .catch(() => undefined);

  revalidatePath("/panel/usuarios");
  return { status: "success", message: active ? "Usuario activado." : "Usuario desactivado." };
}

export async function resetStaffPassword(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getAdminSession())) return NOT_ALLOWED;

  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Revisa la contraseña.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { error } = await createAdminSupabase().auth.admin.updateUserById(parsed.data.id, { password: parsed.data.password });
  if (error) return { status: "error", message: "No se pudo cambiar la contraseña." };
  return { status: "success", message: "Contraseña actualizada." };
}
