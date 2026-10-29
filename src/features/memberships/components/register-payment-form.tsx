"use client";

import { CalendarCheck, Loader2, Wallet } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { idleState } from "@/shared/lib/action-state";
import { formatDate } from "@/shared/lib/format";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input, NativeSelect } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { computePaymentPeriod, nextPaymentDate } from "../domain/periods";
import { PAYMENT_METHODS } from "../domain/schemas";
import { registerPayment } from "../server/actions";

interface RegisterPaymentFormProps {
  membershipId: string;
  /** Agreed price of the membership, preloaded as the amount (PRD M8 rule 4). */
  defaultAmount: number;
  startDate: string;
  paidUntil: string | null;
  durationMonths: number;
  /** Today in Colombia (yyyy-mm-dd), computed on the server so the preview matches the database. */
  today: string;
}

export function RegisterPaymentForm({ membershipId, defaultAmount, startDate, paidUntil, durationMonths, today }: RegisterPaymentFormProps) {
  const [state, formAction, pending] = useActionState(registerPayment, idleState);
  useActionToast(state);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const errors = state.fieldErrors ?? {};
  const echoed = state.values;

  // Collapse the form once the payment is saved; the fields reset on their own after the action.
  useEffect(() => {
    if (state.status === "success") detailsRef.current?.removeAttribute("open");
  }, [state]);

  const period = computePaymentPeriod({ fechaInicio: startDate, pagadoHasta: paidUntil, duracionMeses: durationMonths, hoy: today });
  const field = (name: string) => ({ id: `pago-${name}`, name, "aria-invalid": Boolean(errors[name]), "aria-describedby": `pago-${name}-error` });

  return (
    <details ref={detailsRef} className="group rounded-lg border" open={state.status === "error" || undefined}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
        <Wallet className="size-4 text-primary" aria-hidden />
        Registrar pago
      </summary>
      <form action={formAction} className="grid gap-4 border-t p-4" noValidate>
        <input type="hidden" name="membresia_id" value={membershipId} />

        <p className="flex items-start gap-2 rounded-md bg-secondary p-3 text-sm">
          <CalendarCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            Este pago cubrirá del <strong className="tabular">{formatDate(period.desde)}</strong> al{" "}
            <strong className="tabular">{formatDate(period.hasta)}</strong>. El próximo pago será el{" "}
            <strong className="tabular">{formatDate(nextPaymentDate(period.hasta))}</strong>.
          </span>
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="pago-monto">Monto (COP) *</Label>
            <Input {...field("monto")} defaultValue={echoed?.monto ?? String(defaultAmount)} inputMode="numeric" required />
            <FieldError id="pago-monto-error" errors={errors.monto} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pago-metodo">Método *</Label>
            <NativeSelect {...field("metodo")} defaultValue={echoed?.metodo ?? "efectivo"}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </NativeSelect>
            <FieldError id="pago-metodo-error" errors={errors.metodo} />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="pago-referencia">Referencia (opcional)</Label>
            <Input {...field("referencia")} defaultValue={echoed?.referencia ?? ""} placeholder="Número de comprobante" autoComplete="off" maxLength={60} />
            <FieldError id="pago-referencia-error" errors={errors.referencia} />
          </div>
        </div>

        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          Guardar pago
        </Button>
      </form>
    </details>
  );
}
