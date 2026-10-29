"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/features/auth/server/session";
import { echoValues, type ActionState } from "@/shared/lib/action-state";
import { dbErrorMessage } from "@/shared/lib/db-errors";
import { createServerSupabase } from "@/shared/supabase/server";
import { siteSchema } from "../domain/schemas";

export async function saveSite(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getAdminSession())) return { status: "error", message: "Solo el administrador edita el sitio web." };

  const parsed = siteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values: echoValues(formData),
    };
  }

  const supabase = await createServerSupabase();
  // .select() makes a silent RLS rejection (zero rows updated) visible instead of reporting a false success.
  const { data, error } = await supabase.from("sitio").update(parsed.data).eq("id", true).select("id");
  if (error || !data?.length) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  revalidatePath("/");
  revalidatePath("/panel/sitio");
  return { status: "success", message: "Sitio actualizado. Los cambios ya se ven en la página." };
}
