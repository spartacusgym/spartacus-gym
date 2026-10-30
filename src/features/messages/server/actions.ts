"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession, getStaffSession } from "@/features/auth/server/session";
import { echoValues, type ActionState } from "@/shared/lib/action-state";
import { dbErrorMessage } from "@/shared/lib/db-errors";
import { formatDate } from "@/shared/lib/format";
import { createServerSupabase } from "@/shared/supabase/server";
import {
  REMINDER_KINDS,
  dueDate,
  reminderKindFor,
  reminderLink,
  reminderTemplateSchema,
  renderReminder,
} from "../domain/payment-reminder";
import { reactivationLink, reactivationTemplateSchema, renderReactivation } from "../domain/reactivation";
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

/**
 * Builds the «come back» message for a member who stopped attending, logs it and returns the wa.me link.
 * Like the welcome, nothing is sent automatically: staff presses «Enviar» in WhatsApp.
 */
export async function sendReactivation(memberId: string): Promise<WelcomeResult> {
  const session = await getStaffSession();
  if (!session) return SESSION_ENDED;
  if (!z.uuid().safeParse(memberId).success) return { status: "error", message: "Socio no encontrado." };

  const supabase = await createServerSupabase();
  const [member, template] = await Promise.all([
    supabase.from("socios_estado").select("nombre, telefono").eq("id", memberId).maybeSingle(),
    supabase.from("plantillas_mensaje").select("texto").eq("tipo", "reactivacion").eq("activa", true).maybeSingle(),
  ]);
  if (!member.data) return { status: "error", message: "Socio no encontrado." };
  if (!template.data) return { status: "error", message: "La plantilla de reactivación está apagada o no existe." };

  const text = renderReactivation(template.data.texto, member.data.nombre);
  const href = reactivationLink(member.data.telefono, text);
  if (!href) return { status: "error", message: "El celular del socio no es válido." };

  const { error } = await supabase
    .from("mensajes")
    .insert({ socio_id: memberId, tipo: "reactivacion", canal: "whatsapp_manual", texto: text, enviado_por: session.userId });
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePath("/panel", "layout");
  return { status: "success", message: "Mensaje listo en WhatsApp.", href };
}

/** Saves the «come back» template (administrator only). */
export async function saveReactivationTemplate(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getAdminSession())) return { status: "error", message: "Solo el administrador edita las plantillas." };

  const parsed = reactivationTemplateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values: echoValues(formData),
    };
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("plantillas_mensaje").update({ texto: parsed.data.texto }).eq("tipo", "reactivacion").select("tipo");
  if (error || !data?.length) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  revalidatePath("/panel/sitio");
  return { status: "success", message: "Plantilla de reactivación guardada." };
}

/**
 * Builds the payment reminder for a member who is about to expire, overdue or never paid, logs it and returns the
 * wa.me link. The template depends on the member's state; nothing is sent automatically (staff presses «Enviar»).
 */
export async function sendPaymentReminder(memberId: string): Promise<WelcomeResult> {
  const session = await getStaffSession();
  if (!session) return SESSION_ENDED;
  if (!z.uuid().safeParse(memberId).success) return { status: "error", message: "Socio no encontrado." };

  const supabase = await createServerSupabase();
  const member = await supabase
    .from("socios_estado")
    .select("nombre, telefono, activo, estado, plan_nombre, precio, proximo_pago, fecha_inicio")
    .eq("id", memberId)
    .maybeSingle();
  if (!member.data || !member.data.activo) return { status: "error", message: "Socio no encontrado." };

  const kind = reminderKindFor(member.data.estado);
  if (!kind || !member.data.plan_nombre) return { status: "error", message: "Este socio no tiene un pago por recordar." };

  const template = await supabase.from("plantillas_mensaje").select("texto").eq("tipo", kind).eq("activa", true).maybeSingle();
  if (!template.data) return { status: "error", message: "La plantilla del recordatorio está apagada o no existe." };

  const text = renderReminder(template.data.texto, {
    nombre: member.data.nombre,
    plan: member.data.plan_nombre,
    monto: member.data.precio,
    fecha: dueDate(member.data),
  });
  const href = reminderLink(member.data.telefono, text);
  if (!href) return { status: "error", message: "El celular del socio no es válido." };

  const { error } = await supabase
    .from("mensajes")
    .insert({ socio_id: memberId, tipo: kind, canal: "whatsapp_manual", texto: text, enviado_por: session.userId });
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePath("/panel", "layout");
  return { status: "success", message: "Recordatorio listo en WhatsApp.", href };
}

const reminderTemplateFormSchema = reminderTemplateSchema.extend({ tipo: z.enum(REMINDER_KINDS) });

/** Saves one of the two payment reminder templates (administrator only). */
export async function saveReminderTemplate(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getAdminSession())) return { status: "error", message: "Solo el administrador edita las plantillas." };

  const parsed = reminderTemplateFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values: echoValues(formData),
    };
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("plantillas_mensaje").update({ texto: parsed.data.texto }).eq("tipo", parsed.data.tipo).select("tipo");
  if (error || !data?.length) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  revalidatePath("/panel/sitio");
  return { status: "success", message: "Plantilla de recordatorio guardada." };
}
