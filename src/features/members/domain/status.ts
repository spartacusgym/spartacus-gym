import type { EstadoSocio } from "@/shared/supabase/database.types";

export const STATUS_LABEL: Record<EstadoSocio, string> = {
  al_dia: "Al día",
  por_vencer: "Por vencer",
  vencido: "Vencido",
  pendiente_pago: "Pendiente de pago",
  sin_membresia: "Sin membresía",
};

export const STATUS_TONE: Record<EstadoSocio, "success" | "warning" | "danger" | "orange" | "neutral"> = {
  al_dia: "success",
  por_vencer: "warning",
  vencido: "danger",
  pendiente_pago: "orange",
  sin_membresia: "neutral",
};

export const STATUS_FILTERS = ["todos", "al_dia", "por_vencer", "vencido", "pendiente_pago", "sin_membresia", "inactivos", "sin_documento"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export function parseStatusFilter(value: string | undefined): StatusFilter {
  return (STATUS_FILTERS as readonly string[]).includes(value ?? "") ? (value as StatusFilter) : "todos";
}
