"use client";

import { Loader2, Plus } from "lucide-react";
import { useActionState, useState } from "react";
import { idleState } from "@/shared/lib/action-state";
import { formatCOP } from "@/shared/lib/format";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input, NativeSelect, Textarea } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { PAYMENT_METHODS } from "../domain/schemas";
import { assignMembership } from "../server/actions";

export interface AssignablePlan {
  id: string;
  nombre: string;
  precio: number;
  cupo_personas: number;
  frecuencia: string;
  publico: boolean;
}

interface AssignMembershipFormProps {
  memberId: string;
  plans: AssignablePlan[];
  /** Members without an active membership who can be the companion in a 2-person plan. */
  companions: { id: string; nombre: string }[];
  today: string;
}

export function AssignMembershipForm({ memberId, plans, companions, today }: AssignMembershipFormProps) {
  const [state, formAction, pending] = useActionState(assignMembership, idleState);
  useActionToast(state);
  const errors = state.fieldErrors ?? {};
  const echoed = state.values;

  const [planId, setPlanId] = useState(echoed?.plan_id ?? "");
  const [price, setPrice] = useState(echoed?.precio ?? "");
  const [withPayment, setWithPayment] = useState(echoed?.con_pago === "on");
  const [paymentAmount, setPaymentAmount] = useState(echoed?.pago_monto ?? "");

  const plan = plans.find((p) => p.id === planId);
  const field = (name: string) => ({ id: `asignar-${name}`, name, "aria-invalid": Boolean(errors[name]), "aria-describedby": `asignar-${name}-error` });

  function onPlanChange(id: string) {
    setPlanId(id);
    const next = plans.find((p) => p.id === id);
    // The catalog price is only a suggestion: it is loaded here and stays editable (PRD M7).
    if (next) {
      setPrice(String(next.precio));
      setPaymentAmount(String(next.precio));
    }
  }

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <input type="hidden" name="socio_id" value={memberId} />

      <div className="grid gap-2">
        <Label htmlFor="asignar-plan_id">Plan *</Label>
        <NativeSelect {...field("plan_id")} value={planId} onChange={(e) => onPlanChange(e.target.value)} required>
          <option value="" disabled>
            Elige un plan
          </option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre} · {formatCOP(p.precio)}
              {p.publico ? "" : " (especial)"}
            </option>
          ))}
        </NativeSelect>
        {plan && <p className="text-xs text-muted-foreground">{plan.frecuencia}</p>}
        <FieldError id="asignar-plan_id-error" errors={errors.plan_id} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="asignar-precio">Precio acordado (COP) *</Label>
          <Input {...field("precio")} value={price} onChange={(e) => setPrice(e.target.value)} inputMode="numeric" placeholder="90000" required />
          <FieldError id="asignar-precio-error" errors={errors.precio} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="asignar-fecha_inicio">Fecha de inicio *</Label>
          <Input {...field("fecha_inicio")} type="date" defaultValue={echoed?.fecha_inicio ?? today} required />
          <p className="text-xs text-muted-foreground">Define el día de pago de cada mes.</p>
          <FieldError id="asignar-fecha_inicio-error" errors={errors.fecha_inicio} />
        </div>
      </div>

      {plan?.cupo_personas === 2 && (
        <div className="grid gap-2">
          <Label htmlFor="asignar-pareja_id">Acompañante *</Label>
          <NativeSelect {...field("pareja_id")} defaultValue={echoed?.pareja_id ?? ""} required>
            <option value="" disabled>
              {companions.length ? "Elige al acompañante" : "No hay socios sin membresía"}
            </option>
            {companions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </NativeSelect>
          <p className="text-xs text-muted-foreground">Comparten la fecha de pago. Si aún no está registrado, crea primero su ficha.</p>
          <FieldError id="asignar-pareja_id-error" errors={errors.pareja_id} />
        </div>
      )}

      <div className="grid gap-2">
        <Label htmlFor="asignar-notas">Notas (opcional)</Label>
        <Textarea {...field("notas")} defaultValue={echoed?.notas ?? ""} rows={2} maxLength={500} />
        <FieldError id="asignar-notas-error" errors={errors.notas} />
      </div>

      <div className="grid gap-4 rounded-lg border p-4">
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            name="con_pago"
            checked={withPayment}
            onChange={(e) => setWithPayment(e.target.checked)}
            className="size-5 accent-primary"
          />
          Registrar el primer pago ahora
        </label>
        {withPayment && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="asignar-pago_monto">Monto (COP) *</Label>
              <Input
                {...field("pago_monto")}
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                inputMode="numeric"
                placeholder="90000"
              />
              <FieldError id="asignar-pago_monto-error" errors={errors.pago_monto} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="asignar-pago_metodo">Método *</Label>
              <NativeSelect {...field("pago_metodo")} defaultValue={echoed?.pago_metodo ?? "efectivo"}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </NativeSelect>
              <FieldError id="asignar-pago_metodo-error" errors={errors.pago_metodo} />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="asignar-pago_referencia">Referencia (opcional)</Label>
              <Input {...field("pago_referencia")} defaultValue={echoed?.pago_referencia ?? ""} placeholder="Número de comprobante" maxLength={60} />
              <FieldError id="asignar-pago_referencia-error" errors={errors.pago_referencia} />
            </div>
          </div>
        )}
      </div>

      <Button type="submit" disabled={pending || plans.length === 0} className="justify-self-start">
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
        Asignar membresía
      </Button>
      {plans.length === 0 && <p className="text-sm text-muted-foreground">No hay planes activos. El administrador los crea en «Planes».</p>}
    </form>
  );
}
