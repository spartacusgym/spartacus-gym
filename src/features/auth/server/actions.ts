"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { echoValues, type ActionState } from "@/shared/lib/action-state";
import { createServerSupabase } from "@/shared/supabase/server";
import { HOME_PATH, SIGN_IN_PATH } from "../domain/route-access";
import { signInSchema } from "../domain/schemas";
import { emailForUsername } from "./login-lookup";
import { getSession } from "./session";

const GENERIC_ERROR = "Usuario o contraseña incorrectos.";

/** Address that cannot belong to any account: an unknown username still goes through one Auth attempt against it. */
const NO_ACCOUNT_EMAIL = "sin-cuenta@spartacus-login.invalid";

export async function signIn(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse({ usuario: formData.get("usuario"), password: formData.get("password") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: z.flattenError(parsed.error).fieldErrors, values: echoValues(formData) };
  }

  const { usuario: identifier, password } = parsed.data;
  let email: string | null;
  try {
    email = identifier.kind === "email" ? identifier.value : await emailForUsername(identifier.value);
  } catch (error) {
    console.error("[sign-in] could not resolve the username", error);
    return { status: "error", message: "No se pudo iniciar sesión. Inténtalo de nuevo.", values: echoValues(formData) };
  }

  const supabase = await createServerSupabase();
  // An unknown username takes the same road (one Auth attempt that fails) as a wrong password, so neither the
  // message nor the response time tells whether the username exists.
  const { error } = await supabase.auth.signInWithPassword({ email: email ?? NO_ACCOUNT_EMAIL, password });

  if (error) {
    if (error.status === 429) {
      return { status: "error", message: "Demasiados intentos. Espera un momento y vuelve a intentar.", values: echoValues(formData) };
    }
    // Same message for unknown user and wrong password, so accounts cannot be probed.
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
