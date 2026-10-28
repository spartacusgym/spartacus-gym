import type { EstadoSocio } from "@/shared/supabase/database.types";

export const STATUS_LABEL: Record<EstadoSocio, string> = {
  activo: "Activo",
  por_vencer: "Por vencer",
  vencido: "Vencido",
  sin_plan: "Sin plan",
};

export const STATUS_TONE: Record<EstadoSocio, "success" | "warning" | "danger" | "neutral"> = {
  activo: "success",
  por_vencer: "warning",
  vencido: "danger",
  sin_plan: "neutral",
};

export const STATUS_FILTERS = ["todos", "activo", "por_vencer", "vencido", "sin_plan", "inactivos"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export function parseStatusFilter(value: string | undefined): StatusFilter {
  return (STATUS_FILTERS as readonly string[]).includes(value ?? "") ? (value as StatusFilter) : "todos";
}
