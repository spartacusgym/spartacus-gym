import { ArrowLeft, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { daysSinceVisit, monthLabel, relativeVisitText, totalLabel, weekLabel } from "@/features/attendance/domain/summary";
import { getAttendanceSummary, listRecentCheckIns } from "@/features/attendance/server/queries";
import { requirePageAccess } from "@/features/auth/server/session";
import { MemberForm } from "@/features/members/components/member-form";
import { StatusBadge } from "@/features/members/components/status-badge";
import { ToggleActiveButton } from "@/features/members/components/toggle-active-button";
import { updateMember } from "@/features/members/server/actions";
import { getMember, getWeightHistory } from "@/features/members/server/queries";
import { AssignMembershipForm } from "@/features/memberships/components/assign-membership-form";
import { CancelMembershipForm } from "@/features/memberships/components/cancel-membership-form";
import { ChangePriceForm } from "@/features/memberships/components/change-price-form";
import { RegisterPaymentForm } from "@/features/memberships/components/register-payment-form";
import { VoidPaymentButton } from "@/features/memberships/components/void-payment-button";
import { computePaymentPeriod, dueText } from "@/features/memberships/domain/periods";
import { PRICE_ORIGIN_LABEL, PRICE_REASON_LABEL, defaultEffectiveDate, entryInForce, scheduledChange } from "@/features/memberships/domain/pricing";
import { CANCEL_REASON_LABEL, METHOD_LABEL } from "@/features/memberships/domain/schemas";
import { getMemberFollowUp, getPriceAt, listAssignablePlans, listCompanionCandidates } from "@/features/memberships/server/queries";
import { PaymentReminderButton } from "@/features/messages/components/payment-reminder-button";
import { WelcomeButton } from "@/features/messages/components/welcome-button";
import { MESSAGE_TYPE_LABEL } from "@/features/messages/domain/labels";
import { daysSinceReminder, reminderKindFor, reminderLabel, wasRemindedRecently } from "@/features/messages/domain/payment-reminder";
import { getLastReminder } from "@/features/messages/server/queries";
import { frequencyText } from "@/features/plans/domain/frequency";
import { formatCOP, formatDate, formatDateTime, formatPhone, todayInBogota } from "@/shared/lib/format";
import { PageHeader } from "@/shared/layout/page-header";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Socio" };

const CHECK_IN_ORIGIN_LABEL = { documento: "Por documento", manual: "Manual", huella: "Huellero" } as const;

export default async function MemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ creado?: string }> }) {
  const { id } = await params;
  const session = await requirePageAccess(`/panel/socios/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();
  const { creado } = await searchParams;

  const [member, weights, followUp, checkIns, attendance] = await Promise.all([
    getMember(id),
    getWeightHistory(id),
    getMemberFollowUp(id),
    listRecentCheckIns(id),
    getAttendanceSummary(id),
  ]);
  if (!member) notFound();
  const lastReminder = await getLastReminder(member.id, member.estado);

  const today = todayInBogota();
  const { active, history, payments, messages, priceHistory } = followUp;
  const isAdmin = session.role === "admin";

  // The payment form preloads the price in force on the first day of the period it will cover, not the latest one.
  const paymentPeriod = active
    ? computePaymentPeriod({ fechaInicio: active.fecha_inicio, pagadoHasta: member.pagado_hasta, duracionMeses: active.plan?.duracion_meses ?? 1, hoy: today })
    : null;
  const paymentAmount = active && paymentPeriod ? ((await getPriceAt(active.id, paymentPeriod.desde)) ?? active.price) : 0;

  // Price history of the active membership (administrator only; RLS leaves it empty for recepción).
  const activePrices = active ? priceHistory.filter((h) => h.membresia_id === active.id) : [];
  const upcomingPrice = scheduledChange(activePrices, today);
  const inForceId = entryInForce(activePrices, today)?.id;

  // Without an active membership the screen offers to assign one: load the catalog and the companion candidates then.
  const [plans, companions] = active
    ? [[], []]
    : await Promise.all([listAssignablePlans(), listCompanionCandidates(member.id)]);

  const whatsapp = `https://wa.me/${member.telefono.replace("+", "")}`;
  const welcomeSent = messages.some((m) => m.tipo === "bienvenida");
  const suggestWelcome = Boolean(active) && !welcomeSent;
  const due = dueText(member.dias_para_pago);
  const canRemind = member.activo && Boolean(active) && reminderKindFor(member.estado) !== null;
  const reminderDays = daysSinceReminder(lastReminder, today);
  const lateDays = member.dias_para_pago !== null && member.dias_para_pago < 0 ? -member.dias_para_pago : 0;
  const dueNote =
    member.estado === "vencido" ? `${lateDays} ${lateDays === 1 ? "día" : "días"} de mora` : member.estado === "por_vencer" && due ? `paga ${due}` : null;

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/panel/socios" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Socios
      </Link>
      <PageHeader
        title={member.nombre}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={member.estado} active={member.activo} />
            <span className="tabular">{formatPhone(member.telefono)}</span>
            {!member.documento && <Badge tone="warning">Sin documento</Badge>}
            {dueNote && <span>· {dueNote}</span>}
            {member.origen === "importacion" && <span>· importado</span>}
          </span>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <a href={whatsapp} target="_blank" rel="noreferrer">
                <MessageCircle aria-hidden />
                WhatsApp
              </a>
            </Button>
            {active && <WelcomeButton memberId={member.id} memberName={member.nombre} authorizesWhatsapp={member.autoriza_whatsapp} suggested={suggestWelcome} />}
            {isAdmin && <ToggleActiveButton id={member.id} active={member.activo} name={member.nombre} />}
          </>
        }
      />

      {creado === "1" && (
        <p className="mb-6 rounded-lg border border-success/40 bg-success-soft p-3 text-sm text-success" role="status">
          Socio registrado. Ahora puedes asignarle una membresía.
        </p>
      )}
      {!member.documento && member.activo && (
        <p className="mb-6 rounded-lg border border-orange/40 bg-orange-soft p-3 text-sm" role="status">
          Este socio no tiene documento registrado, así que no podrá registrar su ingreso en la entrada. Complétalo en la <strong>Ficha</strong>.
        </p>
      )}
      {suggestWelcome && (
        <p className="mb-6 rounded-lg border border-primary/40 p-3 text-sm" role="status">
          Aún no se ha enviado la bienvenida. Usa <strong>Enviar bienvenida</strong> para abrir WhatsApp con el mensaje listo.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Membresía</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              {active ? (
                <>
                  <div className="grid gap-2 text-sm">
                    <Row label="Plan" value={active.plan?.nombre ?? member.plan_nombre ?? "—"} />
                    {active.plan && (
                      <Row
                        label="Frecuencia"
                        value={frequencyText({ frecuencia: active.plan.frecuencia, dias_por_semana: active.plan.dias_por_semana, horarios: active.plan.horarios })}
                      />
                    )}
                    <Row label="Precio actual" value={formatCOP(active.price)} />
                    {upcomingPrice && <Row label="Cambia a" value={`${formatCOP(upcomingPrice.precio)} desde el ${formatDate(upcomingPrice.vigente_desde)}`} />}
                    <Row label="Inicio" value={formatDate(active.fecha_inicio)} />
                    <Row label="Pagado hasta" value={member.pagado_hasta ? formatDate(member.pagado_hasta) : "Sin pagos"} />
                    <Row label="Próximo pago" value={member.proximo_pago ? `${formatDate(member.proximo_pago)}${due ? ` (${due})` : ""}` : "—"} />
                    {active.companionName && <Row label="Acompañante" value={active.companionName} />}
                    {active.notas && <Row label="Notas" value={active.notas} />}
                  </div>
                  {canRemind && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 p-3">
                      <div className="grid gap-0.5 text-sm">
                        <span className="font-medium">
                          {member.estado === "por_vencer" ? "El pago está por vencer" : member.estado === "vencido" ? "El pago está vencido" : "Tiene un pago pendiente"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {reminderLabel(reminderDays)}
                          {!member.autoriza_whatsapp && " · Sin autorización de WhatsApp"}
                        </span>
                      </div>
                      <PaymentReminderButton memberId={member.id} resend={wasRemindedRecently(reminderDays)} />
                    </div>
                  )}
                  <div className="grid gap-3">
                    <RegisterPaymentForm
                      membershipId={active.id}
                      defaultAmount={paymentAmount}
                      startDate={active.fecha_inicio}
                      paidUntil={member.pagado_hasta}
                      durationMonths={active.plan?.duracion_meses ?? 1}
                      today={today}
                    />
                    {isAdmin && (
                      <ChangePriceForm
                        membershipId={active.id}
                        currentPrice={active.price}
                        defaultDate={defaultEffectiveDate(member.proximo_pago, today)}
                        today={today}
                      />
                    )}
                    <CancelMembershipForm membershipId={active.id} startDate={active.fecha_inicio} today={today} />
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    {member.activo ? "Este socio no tiene una membresía activa. Asígnale un plan para empezar a cobrar." : "El socio está desactivado: reactívalo para asignarle una membresía."}
                  </p>
                  {member.activo && (
                    <AssignMembershipForm
                      memberId={member.id}
                      today={today}
                      companions={companions}
                      plans={plans.map((plan) => ({
                        id: plan.id,
                        nombre: plan.nombre,
                        precio: plan.precio,
                        cupo_personas: plan.cupo_personas,
                        publico: plan.publico,
                        frecuencia: frequencyText({ frecuencia: plan.frecuencia, dias_por_semana: plan.dias_por_semana, horarios: plan.horarios }),
                      }))}
                    />
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pagos</CardTitle>
            </CardHeader>
            <CardContent>
              {payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin pagos registrados.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {payments.map((p) => (
                    <li key={p.id} className="grid gap-1 py-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={p.anulado ? "tabular font-semibold text-muted-foreground line-through" : "tabular font-semibold"}>
                          {formatCOP(p.monto)}
                        </span>
                        <div className="flex items-center gap-2">
                          {p.anulado && <Badge tone="danger">Anulado</Badge>}
                          {isAdmin && !p.anulado && <VoidPaymentButton paymentId={p.id} label={`${formatCOP(p.monto)} del ${formatDate(p.fecha_pago)}`} />}
                        </div>
                      </div>
                      <p className="tabular text-muted-foreground">
                        Cubre {formatDate(p.periodo_desde)} → {formatDate(p.periodo_hasta)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(p.fecha_pago)} · {METHOD_LABEL[p.metodo]}
                        {p.referencia ? ` · ${p.referencia}` : ""}
                        {p.registeredByName ? ` · ${p.registeredByName}` : ""}
                      </p>
                      {p.anulado && (
                        <p className="text-xs text-muted-foreground">
                          Anulado el {p.anulado_en ? formatDateTime(p.anulado_en) : "—"}
                          {p.motivo_anulacion ? `: ${p.motivo_anulacion}` : ""}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {isAdmin && active && (
            <Card>
              <CardHeader>
                <CardTitle>Historial de precios</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {activePrices.map((h) => (
                    <li key={h.id} className="grid gap-1 py-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="tabular font-semibold">{formatCOP(h.precio)}</span>
                        <span className="flex items-center gap-2">
                          {h.id === inForceId && <Badge tone="success">Vigente</Badge>}
                          {h.id !== inForceId && h.vigente_desde > today && <Badge tone="warning">Programado</Badge>}
                        </span>
                      </div>
                      <p className="tabular text-muted-foreground">Desde el {formatDate(h.vigente_desde)}</p>
                      <p className="text-xs text-muted-foreground">
                        {h.motivo ? PRICE_REASON_LABEL[h.motivo] : PRICE_ORIGIN_LABEL[h.origen]}
                        {h.motivo && h.origen === "masivo" ? " · por plan" : ""}
                        {h.detalle ? ` · ${h.detalle}` : ""}
                        {` · ${formatDateTime(h.creado_en)}`}
                        {h.changedByName ? ` · ${h.changedByName}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Historial de membresías</CardTitle>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin membresías anteriores.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {history.map((m) => (
                    <li key={m.id} className="grid gap-0.5 py-3 text-sm">
                      <p className="font-medium">
                        {m.plan?.nombre ?? "Plan"} · {formatCOP(m.price)}
                      </p>
                      <p className="tabular text-muted-foreground">
                        {formatDate(m.fecha_inicio)} → {formatDate(m.fecha_cancelacion)}
                        {m.motivo_cancelacion ? ` · ${CANCEL_REASON_LABEL[m.motivo_cancelacion]}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Ficha</CardTitle>
            </CardHeader>
            <CardContent>
              <MemberForm
                action={updateMember.bind(null, member.id)}
                defaults={{ ...member, peso_kg: member.peso_kg !== null ? Number(member.peso_kg) : null }}
                submitLabel="Guardar cambios"
              />
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Asistencia</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              {member.ultima_asistencia ? (
                <>
                  <p className="text-muted-foreground">
                    Última visita: <span className="font-medium text-foreground">{formatDateTime(member.ultima_asistencia)}</span>{" "}
                    <span className="text-xs">({relativeVisitText(daysSinceVisit(member.ultima_asistencia, today))})</span>
                  </p>
                  {attendance && (
                    <ul className="tabular grid gap-1 rounded-lg border bg-muted/40 p-3">
                      <li>{weekLabel(attendance.dias_semana, active?.plan)}</li>
                      <li>{monthLabel(attendance.ingresos_mes)}</li>
                      <li>{totalLabel(attendance.ingresos_total)}</li>
                    </ul>
                  )}
                  <ul className="divide-y divide-border">
                    {checkIns.map((c) => (
                      <li key={c.id} className="flex justify-between gap-3 py-2">
                        <span className="tabular">{formatDateTime(c.fecha_hora)}</span>
                        <span className="text-muted-foreground">{CHECK_IN_ORIGIN_LABEL[c.origen]}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-muted-foreground">Sin datos de asistencia</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Mensajes</CardTitle>
            </CardHeader>
            <CardContent>
              {messages.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aún no se ha enviado ningún mensaje.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {messages.map((m) => (
                    <li key={m.id} className="grid gap-1 py-3 text-sm">
                      <p className="font-medium">{MESSAGE_TYPE_LABEL[m.tipo]}</p>
                      <p className="line-clamp-3 text-muted-foreground">{m.texto}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(m.creado_en)}
                        {m.sentByName ? ` · ${m.sentByName}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Peso</CardTitle>
            </CardHeader>
            <CardContent>
              {weights.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin registros.</p>
              ) : (
                <ul className="grid gap-1.5 text-sm">
                  {weights.map((w) => (
                    <li key={w.id} className="flex justify-between">
                      <span className="text-muted-foreground">{formatDate(w.fecha)}</span>
                      <span className="tabular font-medium">{String(w.peso_kg).replace(".", ",")} kg</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="grid gap-2 pt-5 text-xs text-muted-foreground">
              <Row label="Registrado" value={formatDateTime(member.fecha_registro)} />
              <Row
                label="Autorización de datos"
                value={member.autoriza_datos_fecha ? formatDateTime(member.autoriza_datos_fecha) : "Pendiente"}
              />
              <Row label="Autorización WhatsApp" value={member.autoriza_whatsapp ? "Sí" : "No"} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-foreground">{value}</span>
    </div>
  );
}
