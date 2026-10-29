import "server-only";
import type { EstadoSocio } from "@/shared/supabase/database.types";
import { createServerSupabase } from "@/shared/supabase/server";

export interface PlanMembershipRow {
  membershipId: string;
  memberName: string;
  /** Second person of a 2-person plan. */
  companionName: string | null;
  /** Price in force today. */
  currentPrice: number;
  nextPayment: string | null;
  state: EstadoSocio;
}

/** Active memberships of a plan with the price they pay today, one row per membership, for the bulk price change (administrator). */
export async function listPlanMembershipsForPricing(planId: string): Promise<PlanMembershipRow[]> {
  const supabase = await createServerSupabase();
  const [memberships, states] = await Promise.all([
    supabase.from("membresias").select("id, socio_id, socio_pareja_id").eq("plan_id", planId).eq("estado", "activa"),
    supabase
      .from("socios_estado")
      .select("id, nombre, membresia_id, precio, proximo_pago, estado")
      .eq("plan_id", planId)
      .not("membresia_id", "is", null)
      .limit(2000),
  ]);
  if (memberships.error) throw new Error(`No se pudieron cargar las membresías del plan: ${memberships.error.message}`);
  if (states.error) throw new Error(`No se pudo cargar el estado de los socios: ${states.error.message}`);

  const byMember = new Map((states.data ?? []).map((row) => [row.id, row]));

  return (memberships.data ?? [])
    .flatMap((membership) => {
      const holder = byMember.get(membership.socio_id);
      if (!holder || holder.precio === null) return [];
      return [
        {
          membershipId: membership.id,
          memberName: holder.nombre,
          companionName: membership.socio_pareja_id ? (byMember.get(membership.socio_pareja_id)?.nombre ?? null) : null,
          currentPrice: holder.precio,
          nextPayment: holder.proximo_pago,
          state: holder.estado,
        },
      ];
    })
    .sort((a, b) => a.memberName.localeCompare(b.memberName, "es"));
}
