"use client";

import { Loader2, Tag } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { addDays } from "@/features/member-import/domain/dates";
import { idleState } from "@/shared/lib/action-state";
import { formatCOP, formatDate } from "@/shared/lib/format";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input, NativeSelect } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { MAX_ADVANCE_DAYS, PRICE_REASONS } from "../domain/pricing";
import { changeMembershipPrice } from "../server/actions";

interface ChangePriceFormProps {
  membershipId: string;
  /** Price in force today, shown so the change is read against it. */
  currentPrice: number;
  /** The next payment date (or today): the new price starts here unless the administrator picks another day. */
  defaultDate: string;
  today: string;
}

/** Administrator only: new price for this membership from a date on. Past payments keep what was charged. */
export function ChangePriceForm({ membershipId, currentPrice, defaultDate, today }: ChangePriceFormProps) {
  const [state, formAction, pending] = useActionState(changeMembershipPrice, idleState);
  useActionToast(state);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const errors = state.fieldErrors ?? {};
  const echoed = state.values;

  useEffect(() => {
    if (state.status === "success") detailsRef.current?.removeAttribute("open");
  }, [state]);

  const field = (name: string) => ({ id: `precio-${name}`, name, "aria-invalid": Boolean(errors[name]), "aria-describedby": `precio-${name}-error` });

  return (
    <details ref={detailsRef} className="rounded-lg border" open={state.status === "error" || undefined}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
        <Tag className="size-4 text-primary" aria-hidden />
        Cambiar precio
      </summary>
      <form action={formAction} className="grid gap-4 border-t p-4" noValidate>
        <input type="hidden" name="membresia_id" value={membershipId} />
        <p className="text-sm text-muted-foreground">
          Hoy paga <strong className="tabular text-foreground">{formatCOP(currentPrice)}</strong>. El precio nuevo aplica desde la fecha que elijas; los pagos ya
          registrados no cambian. Por defecto empieza en el próximo pago ({formatDate(defaultDate)}).
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="precio-precio">Precio nuevo (COP) *</Label>
            <Input {...field("precio")} defaultValue={echoed?.precio ?? String(currentPrice)} inputMode="numeric" required />
            <FieldError id="precio-precio-error" errors={errors.precio} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="precio-vigente_desde">Aplica desde *</Label>
            <Input
              {...field("vigente_desde")}
              type="date"
              min={today}
              max={addDays(today, MAX_ADVANCE_DAYS)}
              defaultValue={echoed?.vigente_desde ?? defaultDate}
              required
            />
            <FieldError id="precio-vigente_desde-error" errors={errors.vigente_desde} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="precio-motivo">Motivo *</Label>
            <NativeSelect {...field("motivo")} defaultValue={echoed?.motivo ?? "aumento_de_costos"} required>
              {PRICE_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </NativeSelect>
            <FieldError id="precio-motivo-error" errors={errors.motivo} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="precio-detalle">Nota (opcional)</Label>
            <Input {...field("detalle")} defaultValue={echoed?.detalle ?? ""} maxLength={200} autoComplete="off" />
            <FieldError id="precio-detalle-error" errors={errors.detalle} />
          </div>
        </div>
        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          Guardar precio
        </Button>
      </form>
    </details>
  );
}
