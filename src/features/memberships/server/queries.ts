import "server-only";
import { monthRange } from "../domain/periods";
import { listPlans, type PlanWithSchedules } from "@/features/plans/server/queries";
import { todayInBogota } from "@/shared/lib/format";
import type { MembresiaRow, MensajeRow, PagoRow, PrecioMembresiaRow, SocioEstadoRow } from "@/shared/supabase/database.types";
import { createServerSupabase } from "@/shared/supabase/server";

export interface MembershipWithPlan extends MembresiaRow {
  plan: PlanWithSchedules | null;
  /** Price in force today (or on the cancellation date for a cancelled membership); `precio` is only the one agreed on assignment. */
  price: number;
  /** Name of the other person in a 2-person plan, from the point of view of the member being viewed. */
  companionName: string | null;
}

export interface PaymentRecord extends PagoRow {
  registeredByName: string | null;
}

export interface MessageRecord extends MensajeRow {
  sentByName: string | null;
}

export interface PriceHistoryRecord extends PrecioMembresiaRow {
  changedByName: string | null;
}

export interface MemberFollowUp {
  /** Active membership first, then the history newest first. */
  active: MembershipWithPlan | null;
  history: MembershipWithPlan[];
  payments: PaymentRecord[];
  messages: MessageRecord[];
  /** Price history of every membership of the member, newest first. Only the administrator can read it (RLS): empty for recepción. */
  priceHistory: PriceHistoryRecord[];
  welcomeTemplate: string | null;
}

async function staffNames(ids: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return new Map();
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc("nombres_staff", { p_ids: unique });
  return new Map((data ?? []).map((row) => [row.id, row.nombre]));
}

/** Everything the member screen needs besides the member row itself (PRD M9). */
export async function getMemberFollowUp(memberId: string): Promise<MemberFollowUp> {
  const supabase = await createServerSupabase();

  const [memberships, plans, template] = await Promise.all([
    supabase
      .from("membresias")
      .select("*")
      .or(`socio_id.eq.${memberId},socio_pareja_id.eq.${memberId}`)
      .order("fecha_inicio", { ascending: false })
      .order("creado_en", { ascending: false }),
    listPlans(),
    supabase.from("plantillas_mensaje").select("texto").eq("tipo", "bienvenida").eq("activa", true).maybeSingle(),
  ]);
  if (memberships.error) throw new Error(`No se pudieron cargar las membresías: ${memberships.error.message}`);

  const rows = memberships.data ?? [];
  const membershipIds = rows.map((m) => m.id);
  const companionIds = rows.map((m) => (m.socio_id === memberId ? m.socio_pareja_id : m.socio_id)).filter((id): id is string => Boolean(id));

  const today = todayInBogota();
  const [payments, messages, companions, prices, priceHistory] = await Promise.all([
    membershipIds.length
      ? supabase.from("pagos").select("*").in("membresia_id", membershipIds).order("periodo_hasta", { ascending: false }).order("creado_en", { ascending: false })
      : Promise.resolve({ data: [] as PagoRow[], error: null }),
    supabase.from("mensajes").select("*").eq("socio_id", memberId).order("creado_en", { ascending: false }).limit(20),
    companionIds.length ? supabase.from("socios").select("id, nombre").in("id", companionIds) : Promise.resolve({ data: [], error: null }),
    Promise.all(rows.map((m) => supabase.rpc("precio_en", { p_membresia: m.id, p_fecha: m.fecha_cancelacion ?? today }))),
    membershipIds.length
      ? supabase
          .from("precios_membresia")
          .select("*")
          .in("membresia_id", membershipIds)
          .order("vigente_desde", { ascending: false })
          .order("creado_en", { ascending: false })
      : Promise.resolve({ data: [] as PrecioMembresiaRow[], error: null }),
  ]);
  if (payments.error) throw new Error(`No se pudieron cargar los pagos: ${payments.error.message}`);
  if (messages.error) throw new Error(`No se pudieron cargar los mensajes: ${messages.error.message}`);

  if (priceHistory.error) throw new Error(`No se pudo cargar el historial de precios: ${priceHistory.error.message}`);

  const names = await staffNames([
    ...(payments.data ?? []).map((p) => p.registrado_por),
    ...(messages.data ?? []).map((m) => m.enviado_por),
    ...(priceHistory.data ?? []).map((h) => h.creado_por),
  ]);
  const planById = new Map(plans.map((p) => [p.id, p]));
  const companionName = new Map((companions.data ?? []).map((c) => [c.id, c.nombre]));

  const withPlan: MembershipWithPlan[] = rows.map((m, index) => ({
    ...m,
    plan: planById.get(m.plan_id) ?? null,
    price: prices[index].data ?? m.precio,
    companionName: companionName.get((m.socio_id === memberId ? m.socio_pareja_id : m.socio_id) ?? "") ?? null,
  }));

  return {
    active: withPlan.find((m) => m.estado === "activa") ?? null,
    history: withPlan.filter((m) => m.estado === "cancelada"),
    payments: (payments.data ?? []).map((p) => ({ ...p, registeredByName: p.registrado_por ? (names.get(p.registrado_por) ?? null) : null })),
    messages: (messages.data ?? []).map((m) => ({ ...m, sentByName: m.enviado_por ? (names.get(m.enviado_por) ?? null) : null })),
    priceHistory: (priceHistory.data ?? []).map((h) => ({ ...h, changedByName: h.creado_por ? (names.get(h.creado_por) ?? null) : null })),
    welcomeTemplate: template.data?.texto ?? null,
  };
}

/** Price a membership pays for a period starting on `date`: the price in force that day, which is what the payment form preloads. */
export async function getPriceAt(membershipId: string, date: string): Promise<number | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc("precio_en", { p_membresia: membershipId, p_fecha: date });
  return data ?? null;
}

/** Plans recepción can assign: active ones, public or special. */
export async function listAssignablePlans(): Promise<PlanWithSchedules[]> {
  return (await listPlans()).filter((plan) => plan.activo);
}

/** Active members without an active membership, as candidates for the companion of a 2-person plan. */
export async function listCompanionCandidates(excludeId: string): Promise<{ id: string; nombre: string }[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("socios_estado")
    .select("id, nombre")
    .eq("activo", true)
    .eq("estado", "sin_membresia")
    .neq("id", excludeId)
    .order("nombre")
    .limit(500);
  return data ?? [];
}

export interface HomeFigures {
  incomeMonth: number;
  paymentsMonth: number;
  newMemberships: number;
  cancellations: number;
}

/** Income of the month (migration payments and voided ones excluded) plus the month's new and cancelled memberships. */
export async function getHomeFigures(today: string): Promise<HomeFigures> {
  const supabase = await createServerSupabase();
  const { from, to } = monthRange(today);

  const [payments, created, cancelled] = await Promise.all([
    supabase.from("pagos").select("monto").eq("anulado", false).neq("metodo", "migracion").gte("fecha_pago", from).lte("fecha_pago", to),
    supabase.from("membresias").select("id", { count: "exact", head: true }).eq("origen", "manual").gte("fecha_inicio", from).lte("fecha_inicio", to),
    supabase.from("membresias").select("id", { count: "exact", head: true }).eq("estado", "cancelada").gte("fecha_cancelacion", from).lte("fecha_cancelacion", to),
  ]);
  if (payments.error) throw new Error(`No se pudieron cargar los ingresos: ${payments.error.message}`);

  return {
    incomeMonth: (payments.data ?? []).reduce((sum, p) => sum + p.monto, 0),
    paymentsMonth: payments.data?.length ?? 0,
    newMemberships: created.count ?? 0,
    cancellations: cancelled.count ?? 0,
  };
}

/** Members who owe a payment, closest date first: overdue, due within the threshold, and memberships never paid. */
export async function listToCollect(limit = 12): Promise<SocioEstadoRow[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("socios_estado")
    .select("*")
    .eq("activo", true)
    .in("estado", ["vencido", "por_vencer", "pendiente_pago"])
    .order("proximo_pago", { ascending: true, nullsFirst: true })
    .limit(limit);
  return data ?? [];
}
