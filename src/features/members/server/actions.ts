"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminSession, getStaffSession } from "@/features/auth/server/session";
import { echoValues, type ActionState } from "@/shared/lib/action-state";
import { dbErrorMessage } from "@/shared/lib/db-errors";
import { createServerSupabase } from "@/shared/supabase/server";
import { createMemberSchema, memberFormValues, memberSchema } from "../domain/schemas";

const idSchema = z.uuid();

export async function createMember(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const session = await getStaffSession();
  if (!session) return { status: "error", message: "Tu sesión terminó. Ingresa de nuevo." };

  const parsed = createMemberSchema.safeParse(memberFormValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values: echoValues(formData),
    };
  }
  const { peso_kg, ...member } = parsed.data;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("socios")
    .insert({
      ...member,
      autoriza_datos_fecha: member.autoriza_datos ? new Date().toISOString() : null,
      origen: "manual",
      creado_por: session.userId,
    })
    .select("id")
    .single();

  if (error || !data) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  if (peso_kg !== null) {
    await supabase.from("medidas").insert({ socio_id: data.id, peso_kg, creado_por: session.userId });
  }

  revalidatePath("/panel/socios");
  revalidatePath("/panel");
  redirect(`/panel/socios/${data.id}?creado=1`);
}

export async function updateMember(id: string, _previous: ActionState, formData: FormData): Promise<ActionState> {
  const session = await getStaffSession();
  if (!session) return { status: "error", message: "Tu sesión terminó. Ingresa de nuevo." };
  if (!idSchema.safeParse(id).success) return { status: "error", message: "Socio no encontrado." };

  const parsed = memberSchema.safeParse(memberFormValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values: echoValues(formData),
    };
  }
  const { peso_kg, ...member } = parsed.data;

  const supabase = await createServerSupabase();
  const { data: current } = await supabase.from("socios").select("autoriza_datos").eq("id", id).maybeSingle();
  if (!current) return { status: "error", message: "Socio no encontrado." };

  const { error } = await supabase
    .from("socios")
    .update({
      ...member,
      // Keep the original consent date; set it when consent is given now; clear it when withdrawn.
      ...(member.autoriza_datos !== current.autoriza_datos
        ? { autoriza_datos_fecha: member.autoriza_datos ? new Date().toISOString() : null }
        : {}),
    })
    .eq("id", id);
  if (error) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  if (peso_kg !== null) {
    const { data: last } = await supabase
      .from("medidas")
      .select("peso_kg")
      .eq("socio_id", id)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false })
      .limit(1)
      .maybeSingle();
    // Only a changed weight becomes a new history entry.
    if (!last || Number(last.peso_kg) !== peso_kg) {
      await supabase.from("medidas").insert({ socio_id: id, peso_kg, creado_por: session.userId });
    }
  }

  revalidatePath("/panel/socios");
  revalidatePath(`/panel/socios/${id}`);
  revalidatePath("/panel");
  return { status: "success", message: "Cambios guardados." };
}

export async function setMemberActive(id: string, active: boolean): Promise<ActionState> {
  if (!(await getAdminSession())) return { status: "error", message: "Solo el administrador puede desactivar socios." };
  if (!idSchema.safeParse(id).success) return { status: "error", message: "Socio no encontrado." };

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("socios").update({ activo: active }).eq("id", id);
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePath("/panel/socios");
  revalidatePath(`/panel/socios/${id}`);
  revalidatePath("/panel");
  return { status: "success", message: active ? "Socio reactivado." : "Socio desactivado." };
}
