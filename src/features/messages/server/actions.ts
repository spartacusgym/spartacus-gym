"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession, getStaffSession } from "@/features/auth/server/session";
import { echoValues, type ActionState } from "@/shared/lib/action-state";
import { dbErrorMessage } from "@/shared/lib/db-errors";
import { formatDate } from "@/shared/lib/format";
import { createServerSupabase } from "@/shared/supabase/server";
import { renderWelcome, welcomeLink, welcomeTemplateSchema } from "../domain/welcome";

const SESSION_ENDED: ActionState = { status: "error", message: "Tu sesión terminó. Ingresa de nuevo." };

export type WelcomeResult = ActionState & { href?: string };

/**
 * Builds the welcome message from the template, logs it in the member's history and returns the wa.me link.
 * Nothing is sent automatically: the person on reception presses «Enviar» in WhatsApp (PRD M10).
 */
export async function sendWelcome(memberId: string): Promise<WelcomeResult> {
  const session = await getStaffSession();
  if (!session) return SESSION_ENDED;
  if (!z.uuid().safeParse(memberId).success) return { status: "error", message: "Socio no encontrado." };

  const supabase = await createServerSupabase();
  const [member, template] = await Promise.all([
    supabase.from("socios_estado").select("nombre, telefono, plan_nombre, proximo_pago").eq("id", memberId).maybeSingle(),
    supabase.from("plantillas_mensaje").select("texto").eq("tipo", "bienvenida").eq("activa", true).maybeSingle(),
  ]);
  if (!member.data) return { status: "error", message: "Socio no encontrado." };
  if (!member.data.plan_nombre) return { status: "error", message: "Asigna una membresía antes de enviar la bienvenida." };
  if (!template.data) return { status: "error", message: "La plantilla de bienvenida está apagada o no existe." };

  const text = renderWelcome(template.data.texto, {
    nombre: member.data.nombre,
    plan: member.data.plan_nombre,
    proximoPago: member.data.proximo_pago ? formatDate(member.data.proximo_pago) : null,
  });
  const href = welcomeLink(member.data.telefono, text);
  if (!href) return { status: "error", message: "El celular del socio no es válido." };

  const { error } = await supabase
    .from("mensajes")
    .insert({ socio_id: memberId, tipo: "bienvenida", canal: "whatsapp_manual", texto: text, enviado_por: session.userId });
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePath("/panel", "layout");
  return { status: "success", message: "Bienvenida lista en WhatsApp.", href };
}

/** Saves the welcome template (administrator only). */
export async function saveWelcomeTemplate(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getAdminSession())) return { status: "error", message: "Solo el administrador edita las plantillas." };

  const parsed = welcomeTemplateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values: echoValues(formData),
    };
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("plantillas_mensaje").update({ texto: parsed.data.texto }).eq("tipo", "bienvenida").select("tipo");
  if (error || !data?.length) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  revalidatePath("/panel/sitio");
  return { status: "success", message: "Plantilla de bienvenida guardada." };
}
