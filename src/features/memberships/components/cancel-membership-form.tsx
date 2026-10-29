"use client";

import { Loader2, UserMinus } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { idleState } from "@/shared/lib/action-state";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input, NativeSelect } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { CANCEL_REASONS } from "../domain/schemas";
import { cancelMembership } from "../server/actions";

interface CancelMembershipFormProps {
  membershipId: string;
  startDate: string;
  today: string;
}

export function CancelMembershipForm({ membershipId, startDate, today }: CancelMembershipFormProps) {
  const [state, formAction, pending] = useActionState(cancelMembership, idleState);
  useActionToast(state);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const errors = state.fieldErrors ?? {};
  const echoed = state.values;

  useEffect(() => {
    if (state.status === "success") detailsRef.current?.removeAttribute("open");
  }, [state]);

  return (
    <details ref={detailsRef} className="rounded-lg border" open={state.status === "error" || undefined}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
        <UserMinus className="size-4 text-danger" aria-hidden />
        Cancelar membresía
      </summary>
      <form action={formAction} className="grid gap-4 border-t p-4" noValidate>
        <input type="hidden" name="membresia_id" value={membershipId} />
        <p className="text-sm text-muted-foreground">
          La membresía pasa al historial con su fecha y motivo. Una cancelada no se reactiva: si el socio vuelve, se le asigna una nueva.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="cancel-fecha">Fecha de cancelación *</Label>
            <Input
              id="cancel-fecha"
              name="fecha"
              type="date"
              min={startDate}
              max={today}
              defaultValue={echoed?.fecha ?? today}
              aria-invalid={Boolean(errors.fecha)}
              aria-describedby="cancel-fecha-error"
              required
            />
            <FieldError id="cancel-fecha-error" errors={errors.fecha} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cancel-motivo">Motivo *</Label>
            <NativeSelect
              id="cancel-motivo"
              name="motivo"
              defaultValue={echoed?.motivo ?? ""}
              aria-invalid={Boolean(errors.motivo)}
              aria-describedby="cancel-motivo-error"
              required
            >
              <option value="" disabled>
                Elige el motivo
              </option>
              {CANCEL_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </NativeSelect>
            <FieldError id="cancel-motivo-error" errors={errors.motivo} />
          </div>
        </div>
        <Button
          type="submit"
          variant="destructive"
          disabled={pending}
          className="justify-self-start"
          onClick={(event) => {
            if (!window.confirm("¿Cancelar la membresía? Esta acción no se puede deshacer.")) event.preventDefault();
          }}
        >
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          Cancelar membresía
        </Button>
      </form>
    </details>
  );
}
