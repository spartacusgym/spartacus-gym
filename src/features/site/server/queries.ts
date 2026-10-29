import "server-only";
import { cache } from "react";
import { durationLabel, frequencyText } from "@/features/plans/domain/frequency";
import type { SitioRow } from "@/shared/supabase/database.types";
import { createPublicSupabase } from "@/shared/supabase/public";
import { createServerSupabase } from "@/shared/supabase/server";
import { resolveSite, type SiteContent } from "../domain/content";

export interface PublicPlan {
  id: string;
  nombre: string;
  precio: number;
  periodo: string;
  frecuencia: string;
  cupo_personas: number;
  descripcion: string | null;
  beneficios: string[];
  destacado: boolean;
}

export interface PublicSiteData {
  site: SiteContent;
  plans: PublicPlan[];
}

/**
 * Website content and the plans visitors may see, read with the anonymous key. A missing site row or an empty
 * catalog is a valid state (defaults and no cards); a failed query throws so a stale page is never replaced by a blank one.
 */
export const getPublicSite = cache(async (): Promise<PublicSiteData> => {
  const supabase = createPublicSupabase();
  const [site, plans, schedules] = await Promise.all([
    supabase.from("sitio").select("*").maybeSingle(),
    supabase.from("planes").select("*").eq("publico", true).eq("activo", true).order("orden").order("nombre"),
    supabase.from("plan_horarios").select("*").order("hora_inicio"),
  ]);
  if (site.error || plans.error || schedules.error) {
    console.error("[site] could not load the public content", site.error ?? plans.error ?? schedules.error);
    throw new Error("No se pudo cargar el contenido del sitio");
  }

  const byPlan = Map.groupBy(schedules.data, (s) => s.plan_id);
  return {
    site: resolveSite(site.data),
    plans: plans.data.map((plan) => ({
      id: plan.id,
      nombre: plan.nombre,
      precio: plan.precio,
      periodo: durationLabel(plan.duracion_meses),
      frecuencia: frequencyText({
        frecuencia: plan.frecuencia,
        dias_por_semana: plan.dias_por_semana,
        horarios: byPlan.get(plan.id) ?? [],
      }),
      cupo_personas: plan.cupo_personas,
      descripcion: plan.descripcion,
      beneficios: plan.beneficios,
      destacado: plan.destacado,
    })),
  };
});

/** The stored website content as the admin last saved it (nulls included), for the edit form. */
export async function getSiteForEdit(): Promise<SitioRow | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("sitio").select("*").maybeSingle();
  if (error) {
    console.error("[site] could not load the site content", error);
    throw new Error("No se pudo cargar el contenido del sitio");
  }
  return data;
}
