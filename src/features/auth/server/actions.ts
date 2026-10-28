"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { echoValues, type ActionState } from "@/shared/lib/action-state";
import { createServerSupabase } from "@/shared/supabase/server";
import { HOME_PATH, SIGN_IN_PATH } from "../domain/route-access";
import { signInSchema } from "../domain/schemas";
import { getSession } from "./session";

const GENERIC_ERROR = "Correo o contraseña incorrectos.";

export async function signIn(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: z.flattenError(parsed.error).fieldErrors, values: echoValues(formData) };
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    if (error.status === 429) {
      return { status: "error", message: "Demasiados intentos. Espera un momento y vuelve a intentar.", values: echoValues(formData) };
    }
    // Same message for unknown email and wrong password, so accounts cannot be probed.
    return { status: "error", message: GENERIC_ERROR, values: echoValues(formData) };
  }

  // A deactivated staff member keeps valid credentials in Auth: close the session right away.
  const session = await getSession();
  if (!session) {
    await supabase.auth.signOut();
    return { status: "error", message: "Tu usuario está desactivado. Habla con el administrador.", values: echoValues(formData) };
  }

  redirect(HOME_PATH);
}

export async function signOut() {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect(SIGN_IN_PATH);
}
