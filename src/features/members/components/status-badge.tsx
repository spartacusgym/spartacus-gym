import type { EstadoSocio } from "@/shared/supabase/database.types";
import { Badge } from "@/shared/ui/badge";
import { STATUS_LABEL, STATUS_TONE } from "../domain/status";

export function StatusBadge({ status, active = true }: { status: EstadoSocio; active?: boolean }) {
  if (!active) return <Badge tone="neutral">Inactivo</Badge>;
  return (
    <Badge tone={STATUS_TONE[status]}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {STATUS_LABEL[status]}
    </Badge>
  );
}
