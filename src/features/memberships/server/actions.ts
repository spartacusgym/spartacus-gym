"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession, getStaffSession } from "@/features/auth/server/session";
import { echoValues, type ActionState } from "@/shared/lib/action-state";
import { dbErrorMessage } from "@/shared/lib/db-errors";
import { formatCOP, formatDate, todayInBogota } from "@/shared/lib/format";
import { createServerSupabase } from "@/shared/supabase/server";
import { bulkPriceSchema, priceChangeSchema } from "../domain/pricing";
import { assignMembershipSchema, cancelSchema, partnerError, paymentSchema, voidPaymentSchema } from "../domain/schemas";

const SESSION_ENDED: ActionState = { status: "error", message: "Tu sesión terminó. Ingresa de nuevo." };

/** Membership and payment changes move the member screen, the lists and the home figures. */
function revalidatePanel() {
  revalidatePath("/panel", "layout");
}

function invalid(error: z.ZodError, formData: FormData): ActionState {
  return {
    status: "error",
    message: "Revisa los campos marcados.",
    fieldErrors: z.flattenError(error).fieldErrors,
    values: echoValues(formData),
  };
}

/** Assigns a plan to a member with the agreed price and, optionally, the first payment in the same step. */
export async function assignMembership(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getStaffSession())) return SESSION_ENDED;

  const parsed = assignMembershipSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);
  const { socio_id, plan_id, precio, fecha_inicio, pareja_id, notas, pago } = parsed.data;

  const supabase = await createServerSupabase();
  const { data: plan } = await supabase.from("planes").select("cupo_personas").eq("id", plan_id).eq("activo", true).maybeSingle();
  if (!plan) return { status: "error", message: "El plan no existe o está inactivo.", values: echoValues(formData) };

  const pairProblem = partnerError(plan, socio_id, pareja_id);
  if (pairProblem) return { status: "error", message: pairProblem, fieldErrors: { pareja_id: [pairProblem] }, values: echoValues(formData) };

  const { error } = await supabase.rpc("asignar_membresia", {
    p_socio: socio_id,
    p_plan: plan_id,
    p_precio: precio,
    p_fecha_inicio: fecha_inicio,
    p_pareja: pareja_id,
    p_notas: notas,
    p_pago: pago,
  });
  if (error) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  revalidatePanel();
  return { status: "success", message: pago ? "Membresía asignada y pago registrado." : "Membresía asignada." };
}

/** Registers a payment; the database computes the period it covers. */
export async function registerPayment(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getStaffSession())) return SESSION_ENDED;

  const parsed = paymentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("registrar_pago", {
    p_membresia: parsed.data.membresia_id,
    p_monto: parsed.data.monto,
    p_metodo: parsed.data.metodo,
    p_referencia: parsed.data.referencia,
  });
  if (error || !data) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  revalidatePanel();
  return { status: "success", message: `Pago registrado. Cubre hasta el ${formatDate(data.periodo_hasta)}.` };
}

/** Cancels the active membership with a date and a reason. */
export async function cancelMembership(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getStaffSession())) return SESSION_ENDED;

  const parsed = cancelSchema(todayInBogota()).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("cancelar_membresia", {
    p_membresia: parsed.data.membresia_id,
    p_fecha: parsed.data.fecha,
    p_motivo: parsed.data.motivo,
  });
  if (error) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  revalidatePanel();
  return { status: "success", message: "Membresía cancelada." };
}

/** Voids a wrongly recorded payment (administrator only); the record stays with who voided it. */
export async function voidPayment(paymentId: string, reason: string | null): Promise<ActionState> {
  if (!(await getAdminSession())) return { status: "error", message: "Solo el administrador puede anular pagos." };

  const parsed = voidPaymentSchema.safeParse({ pago_id: paymentId, motivo: reason ?? undefined });
  if (!parsed.success) return { status: "error", message: "Pago no encontrado." };

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("anular_pago", { p_pago: parsed.data.pago_id, p_motivo: parsed.data.motivo });
  if (error) return { status: "error", message: dbErrorMessage(error) };

  revalidatePanel();
  return { status: "success", message: "Pago anulado." };
}

const PRICES_ADMIN_ONLY: ActionState = { status: "error", message: "Solo el administrador puede cambiar precios." };

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Changes the price of one active membership from a date on (administrator). Past payments are never touched. */
export async function changeMembershipPrice(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getAdminSession())) return PRICES_ADMIN_ONLY;

  const parsed = priceChangeSchema(todayInBogota()).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);
  const { membresia_id, precio, vigente_desde, motivo, detalle } = parsed.data;

  const supabase = await createServerSupabase();
  const { data: changed, error } = await supabase.rpc("cambiar_precio_membresia", {
    p_membresia: membresia_id,
    p_precio: precio,
    p_desde: vigente_desde,
    p_motivo: motivo,
    p_detalle: detalle,
  });
  if (error) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  revalidatePanel();
  return {
    status: "success",
    message: changed
      ? `Precio actualizado: ${formatCOP(precio)} desde el ${formatDate(vigente_desde)}.`
      : "Ese precio ya rige desde esa fecha: no se cambió nada.",
  };
}

interface BulkPriceResult {
  actualizadas: number;
  omitidas: number;
  catalogo: boolean;
}

/** Applies a new price to the active memberships of a plan, minus the excluded ones, in one transaction (administrator). */
export async function applyPlanPrice(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await getAdminSession())) return PRICES_ADMIN_ONLY;

  const parsed = bulkPriceSchema(todayInBogota()).safeParse({ ...Object.fromEntries(formData), excluir: formData.getAll("excluir") });
  if (!parsed.success) return invalid(parsed.error, formData);
  const { plan_id, precio, vigente_desde, motivo, detalle, actualizar_catalogo, excluir } = parsed.data;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("aplicar_precio_plan", {
    p_plan: plan_id,
    p_precio: precio,
    p_desde: vigente_desde,
    p_excluir: excluir,
    p_actualizar_catalogo: actualizar_catalogo,
    p_motivo: motivo,
    p_detalle: detalle,
  });
  if (error || !data) return { status: "error", message: dbErrorMessage(error), values: echoValues(formData) };

  const result = data as unknown as BulkPriceResult;
  // The catalog price is shown on the public site, so a catalog change also refreshes it.
  revalidatePanel();
  revalidatePath("/");

  const parts = [`Precio de ${formatCOP(precio)} aplicado a ${plural(result.actualizadas, "membresía", "membresías")} desde el ${formatDate(vigente_desde)}.`];
  if (result.omitidas > 0) parts.push(`${plural(result.omitidas, "ya tenía", "ya tenían")} ese precio.`);
  if (result.catalogo) parts.push("El precio del plan en el catálogo también se actualizó.");
  return { status: "success", message: parts.join(" ") };
}
