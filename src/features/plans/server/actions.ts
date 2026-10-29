"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminSession } from "@/features/auth/server/session";
import { echoValues, type ActionState } from "@/shared/lib/action-state";
import { dbErrorMessage } from "@/shared/lib/db-errors";
import { createServerSupabase } from "@/shared/supabase/server";
import { planSchema } from "../domain/schemas";

const NOT_ALLOWED: ActionState = { status: "error", message: "Solo el administrador gestiona los planes." };

/** The catalog feeds the public website and every panel page under /panel/planes (list and edit forms). */
function revalidatePlans() {
  revalidatePath("/");
  revalidatePath("/panel/planes", "layout");
}

/** Creates a plan (no `id`) or updates one. The plan and its schedule windows are saved in one database transaction. */
export async function savePlan(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getAdminSession())) return NOT_ALLOWED;

  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId ? rawId : null;
  if (id && !z.uuid().safeParse(id).success) return { status: "error", message: "Plan no encontrado." };

  const parsed = planSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values: echoValues(formData),
    };
  }
  const { horarios, ...plan } = parsed.data;

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("guardar_plan", { p_id: id, p_plan: plan, p_horarios: horarios.map(({ dias, hora_inicio, hora_fin }) => ({ dias, hora_inicio, hora_fin })) });
  if (error) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  revalidatePlans();
  if (!id) redirect("/panel/planes?creado=1");
  return { status: "success", message: "Plan guardado. El sitio ya muestra los cambios." };
}

/** Activates or deactivates a plan. A deactivated plan loses the featured mark, which only visible plans can hold. */
export async function setPlanActive(id: string, active: boolean): Promise<ActionState> {
  if (!(await getAdminSession())) return NOT_ALLOWED;
  if (!z.uuid().safeParse(id).success) return { status: "error", message: "Plan no encontrado." };

  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("planes")
    .update(active ? { activo: true } : { activo: false, destacado: false })
    .eq("id", id);
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePlans();
  return { status: "success", message: active ? "Plan activado." : "Plan desactivado: ya no se asigna ni se muestra." };
}
