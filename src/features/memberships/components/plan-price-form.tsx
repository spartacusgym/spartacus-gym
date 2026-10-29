"use client";

import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { addDays } from "@/features/member-import/domain/dates";
import { StatusBadge } from "@/features/members/components/status-badge";
import { idleState } from "@/shared/lib/action-state";
import { formatCOP, formatDate } from "@/shared/lib/format";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input, NativeSelect } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { MAX_ADVANCE_DAYS, PRICE_REASONS, PRICE_REASON_LABEL, bulkPriceSummary } from "../domain/pricing";
import { applyPlanPrice } from "../server/actions";
import type { PlanMembershipRow } from "../server/pricing-queries";
import type { MotivoPrecio } from "@/shared/supabase/database.types";

interface PlanPriceFormProps {
  plan: { id: string; nombre: string; precio: number; duracion_meses: number };
  memberships: PlanMembershipRow[];
  today: string;
}

/** Digits of a price typed with separators ("100.000", "$ 100 000"), or null when it is not a valid amount. */
function parsePrice(value: string): number | null {
  const digits = value.replace(/[\s.$]/g, "");
  const n = Number(digits);
  return digits !== "" && Number.isInteger(n) && n >= 0 && n <= 50_000_000 ? n : null;
}

const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatCOP(Math.abs(value))}`;

/**
 * Two steps on purpose: first the administrator sets the price, the date and who is left out; then reviews what will
 * happen and confirms. Only the confirmation step submits to the server.
 */
export function PlanPriceForm({ plan, memberships, today }: PlanPriceFormProps) {
  const [state, formAction, pending] = useActionState(applyPlanPrice, idleState);
  useActionToast(state);

  const [step, setStep] = useState<"edit" | "confirm">("edit");
  const [price, setPrice] = useState(String(plan.precio));
  const [since, setSince] = useState(today);
  const [reason, setReason] = useState<MotivoPrecio>("aumento_de_costos");
  const [note, setNote] = useState("");
  const [updateCatalog, setUpdateCatalog] = useState(true);
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());

  const newPrice = parsePrice(price);
  const summary = useMemo(
    () =>
      (newPrice === null
        ? null
        : bulkPriceSummary(
            memberships.map((m) => ({ id: m.membershipId, precio: m.currentPrice })),
            newPrice,
            excluded,
            plan.duracion_meses,
          )),
    [memberships, newPrice, excluded, plan.duracion_meses],
  );
  const dateOk = since >= today && since <= addDays(today, MAX_ADVANCE_DAYS);
  const catalogChanges = updateCatalog && newPrice !== null && newPrice !== plan.precio;
  const canReview = newPrice !== null && dateOk && summary !== null && (summary.affected > 0 || catalogChanges);
  const errors = state.fieldErrors ?? {};

  function toggle(id: string, include: boolean) {
    setExcluded((current) => {
      const next = new Set(current);
      if (include) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (state.status === "success") {
    return (
      <div role="status" className="grid gap-4 rounded-xl border border-success/40 bg-success-soft p-5 text-sm">
        <p className="flex items-start gap-2 text-success">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>{state.message}</span>
        </p>
        <Button asChild variant="outline" className="justify-self-start">
          <Link href="/panel/planes">Volver a planes</Link>
        </Button>
      </div>
    );
  }

  if (step === "confirm" && newPrice !== null && summary) {
    const excludedRows = memberships.filter((m) => excluded.has(m.membershipId));
    return (
      <form action={formAction} className="grid gap-5" noValidate>
        <input type="hidden" name="plan_id" value={plan.id} />
        <input type="hidden" name="precio" value={newPrice} />
        <input type="hidden" name="vigente_desde" value={since} />
        <input type="hidden" name="motivo" value={reason} />
        <input type="hidden" name="detalle" value={note} />
        {updateCatalog && <input type="hidden" name="actualizar_catalogo" value="on" />}
        {[...excluded].map((id) => (
          <input key={id} type="hidden" name="excluir" value={id} />
        ))}
        <input type="hidden" name="confirmado" value="si" />

        <div className="grid gap-3 rounded-xl border border-primary/50 bg-card p-5 text-sm">
          <h2 className="text-lg">Revisa antes de aplicar</h2>
          <ul className="grid gap-2">
            <li>
              El precio de <strong>{plan.nombre}</strong> pasa a <strong className="tabular">{formatCOP(newPrice)}</strong> desde el{" "}
              <strong className="tabular">{formatDate(since)}</strong>. Motivo: {PRICE_REASON_LABEL[reason]}.
            </li>
            <li>
              Cambia en <strong>{summary.affected}</strong> {summary.affected === 1 ? "membresía activa" : "membresías activas"}.
              {summary.unchanged > 0 && ` ${summary.unchanged} ya paga${summary.unchanged === 1 ? "" : "n"} ese precio y se omite${summary.unchanged === 1 ? "" : "n"}.`}
            </li>
            <li>
              Efecto en los ingresos: <strong className="tabular">{signed(summary.monthlyDelta)}</strong> por mes.
            </li>
            <li>{updateCatalog ? `El precio del plan en el catálogo y en el sitio web también pasa a ${formatCOP(newPrice)}.` : "El precio del catálogo no cambia."}</li>
            {excludedRows.length > 0 && (
              <li>
                Se quedan con su precio actual: {excludedRows.map((m) => m.memberName).join(", ")}.
              </li>
            )}
          </ul>
          <p className="text-muted-foreground">Los pagos ya registrados no cambian. El cambio queda en el historial de cada socio.</p>
        </div>

        {state.status === "error" && state.message && (
          <p role="alert" className="rounded-lg border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger">
            {state.message}
          </p>
        )}
        {errors.confirmado && <FieldError id="confirmado-error" errors={errors.confirmado} />}

        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" onClick={() => setStep("edit")} disabled={pending}>
            <ArrowLeft aria-hidden />
            Volver a editar
          </Button>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            Confirmar y aplicar
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="plan-precio">Precio nuevo (COP) *</Label>
          <Input id="plan-precio" value={price} onChange={(event) => setPrice(event.target.value)} inputMode="numeric" aria-invalid={newPrice === null} />
          {newPrice === null && <FieldError id="plan-precio-error" errors={["Escribe el precio en pesos, solo números."]} />}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="plan-desde">Aplica desde *</Label>
          <Input
            id="plan-desde"
            type="date"
            min={today}
            max={addDays(today, MAX_ADVANCE_DAYS)}
            value={since}
            onChange={(event) => setSince(event.target.value)}
            aria-invalid={!dateOk}
          />
          {!dateOk && <FieldError id="plan-desde-error" errors={["Elige hoy o una fecha dentro del próximo año."]} />}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="plan-motivo">Motivo *</Label>
          <NativeSelect id="plan-motivo" value={reason} onChange={(event) => setReason(event.target.value as MotivoPrecio)}>
            {PRICE_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="plan-nota">Nota (opcional)</Label>
          <Input id="plan-nota" value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} autoComplete="off" />
        </div>
      </div>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={updateCatalog} onChange={(event) => setUpdateCatalog(event.target.checked)} className="mt-0.5 size-5 shrink-0 accent-primary" />
        <span>
          Actualizar también el precio del plan en el catálogo (hoy {formatCOP(plan.precio)}). Es el precio sugerido a los socios nuevos y el que muestra el sitio web.
        </span>
      </label>

      <section aria-labelledby="afectadas" className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="afectadas" className="text-lg">
            Membresías activas ({memberships.length})
          </h2>
          <p className="text-sm text-muted-foreground">Desmarca a quien deba conservar su precio actual.</p>
        </div>

        {memberships.length === 0 ? (
          <p className="rounded-lg border p-4 text-sm text-muted-foreground">Este plan no tiene membresías activas. Solo cambiaría el catálogo.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border bg-card">
            {memberships.map((m) => {
              const included = !excluded.has(m.membershipId);
              const samePrice = newPrice !== null && m.currentPrice === newPrice;
              return (
                <li key={m.membershipId}>
                  <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3 text-sm">
                    <input
                      type="checkbox"
                      checked={included}
                      onChange={(event) => toggle(m.membershipId, event.target.checked)}
                      className="size-5 shrink-0 accent-primary"
                    />
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="flex flex-wrap items-center gap-2 font-medium">
                        {m.memberName}
                        {m.companionName && <span className="font-normal text-muted-foreground">+ {m.companionName}</span>}
                        <StatusBadge status={m.state} />
                      </span>
                      <span className="tabular text-xs text-muted-foreground">
                        {m.nextPayment ? `Próximo pago ${formatDate(m.nextPayment)}` : "Sin pagos registrados"}
                      </span>
                    </span>
                    <span className="tabular shrink-0 text-right">
                      <span className={samePrice ? "text-muted-foreground" : ""}>{formatCOP(m.currentPrice)}</span>
                      {samePrice && <span className="block text-xs text-muted-foreground">ya paga este precio</span>}
                      {!samePrice && included && newPrice !== null && <span className="block text-xs text-primary">→ {formatCOP(newPrice)}</span>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {summary && (
        <dl className="grid grid-cols-2 gap-3 rounded-xl border bg-card p-4 text-sm sm:grid-cols-4" aria-live="polite">
          <Figure label="Cambian de precio" value={String(summary.affected)} />
          <Figure label="Ya pagan ese precio" value={String(summary.unchanged)} />
          <Figure label="Excluidas" value={String(summary.excluded)} />
          <Figure label="Ingresos por mes" value={signed(summary.monthlyDelta)} />
        </dl>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={() => setStep("confirm")} disabled={!canReview}>
          Revisar cambio
        </Button>
        {!canReview && newPrice !== null && dateOk && <p className="text-sm text-muted-foreground">No hay nada que cambiar con ese precio.</p>}
      </div>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="tabular text-lg font-semibold">{value}</dd>
    </div>
  );
}
