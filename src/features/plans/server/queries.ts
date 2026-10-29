import "server-only";
import type { PlanHorarioRow, PlanRow } from "@/shared/supabase/database.types";
import { createServerSupabase } from "@/shared/supabase/server";

export interface PlanWithSchedules extends PlanRow {
  horarios: PlanHorarioRow[];
}

/** Every plan, public or special, active or not, with its schedule windows. RLS limits this to staff. */
export async function listPlans(): Promise<PlanWithSchedules[]> {
  const supabase = await createServerSupabase();
  const [plans, schedules] = await Promise.all([
    supabase.from("planes").select("*").order("orden").order("nombre"),
    supabase.from("plan_horarios").select("*").order("hora_inicio"),
  ]);
  if (plans.error || schedules.error) {
    console.error("[plans] could not list the catalog", plans.error ?? schedules.error);
    throw new Error("No se pudo cargar el catálogo de planes");
  }

  const byPlan = Map.groupBy(schedules.data, (s) => s.plan_id);
  return plans.data.map((plan) => ({ ...plan, horarios: byPlan.get(plan.id) ?? [] }));
}
