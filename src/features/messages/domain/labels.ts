import type { MensajeTipo } from "@/shared/supabase/database.types";

export const MESSAGE_TYPE_LABEL: Record<MensajeTipo, string> = {
  bienvenida: "Bienvenida",
  reactivacion: "Para quien dejó de venir",
  recordatorio_por_vencer: "Recordatorio de pago (por vencer)",
  recordatorio_vencido: "Recordatorio de pago (vencido)",
};
