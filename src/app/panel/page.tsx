import { AlertTriangle, CalendarClock, ChevronRight, CircleSlash, Clock, IdCard, TrendingUp, UserCheck, UserMinus, UserPlus, UserX, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { INACTIVITY_DAYS } from "@/features/attendance/domain/summary";
import { listTodayCheckIns } from "@/features/attendance/server/queries";
import { requirePageAccess } from "@/features/auth/server/session";
import { StatusBadge } from "@/features/members/components/status-badge";
import { getMemberCounts } from "@/features/members/server/queries";
import { PaymentReminderButton } from "@/features/messages/components/payment-reminder-button";
import { daysSinceReminder, reminderLabel, wasRemindedRecently } from "@/features/messages/domain/payment-reminder";
import { countInactiveMembers, listPaymentReminders } from "@/features/messages/server/queries";
import { dueText } from "@/features/memberships/domain/periods";
import { getHomeFigures } from "@/features/memberships/server/queries";
import { formatCOP, formatDate, formatPhone, formatTime, todayInBogota } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { PageHeader } from "@/shared/layout/page-header";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Inicio" };

const TODAY_LIST_LIMIT = 15;
const TO_COLLECT_LIMIT = 12;

export default async function HomePage() {
  const session = await requirePageAccess("/panel");
  const [counts, toCollect, figures, todayCheckIns, inactiveCount] = await Promise.all([
    getMemberCounts(),
    listPaymentReminders(TO_COLLECT_LIMIT),
    getHomeFigures(todayInBogota()),
    listTodayCheckIns(TODAY_LIST_LIMIT),
    countInactiveMembers(),
  ]);
  const firstName = session.name.split(" ")[0];

  const tiles = [
    { label: "Socios activos", value: counts.total, icon: Users, href: "/panel/socios", tone: "text-foreground" },
    { label: "Al día", value: counts.al_dia, icon: UserCheck, href: "/panel/socios?estado=al_dia", tone: "text-success" },
    { label: "Por vencer", value: counts.por_vencer, icon: CalendarClock, href: "/panel/socios?estado=por_vencer", tone: "text-primary" },
    { label: "Vencidos", value: counts.vencido, icon: AlertTriangle, href: "/panel/socios?estado=vencido", tone: "text-danger" },
    { label: "Pendientes de pago", value: counts.pendiente_pago, icon: Clock, href: "/panel/socios?estado=pendiente_pago", tone: "text-orange" },
    { label: "Sin membresía", value: counts.sin_membresia, icon: CircleSlash, href: "/panel/socios?estado=sin_membresia", tone: "text-muted-foreground" },
  ];

  return (
    <>
      <PageHeader title={`Hola, ${firstName}`} description="Así está el gimnasio hoy." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {tiles.map(({ label, value, icon: Icon, href, tone }) => (
          <Link key={label} href={href} className="group rounded-xl border bg-card p-4 transition-colors hover:border-primary/60">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-semibold uppercase tracking-wider">{label}</span>
              <Icon className="size-4" aria-hidden />
            </div>
            <p className={cn("tabular mt-2 font-display text-4xl", tone)}>{value}</p>
          </Link>
        ))}
      </div>

      {counts.sin_documento > 0 && (
        <Link
          href="/panel/socios?estado=sin_documento"
          className="mt-3 flex items-center gap-3 rounded-xl border border-orange/40 bg-orange-soft p-4 text-sm transition-colors hover:border-orange"
        >
          <IdCard className="size-5 shrink-0 text-orange" aria-hidden />
          <span className="flex-1">
            <strong className="tabular">{counts.sin_documento}</strong> {counts.sin_documento === 1 ? "socio sin documento" : "socios sin documento"}:{" "}
            {counts.sin_documento === 1 ? "no podrá" : "no podrán"} registrar su ingreso.
          </span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      )}

      {inactiveCount > 0 && (
        <Link
          href="/panel/inactivos"
          className="mt-3 flex items-center gap-3 rounded-xl border border-primary/40 bg-card p-4 text-sm transition-colors hover:border-primary"
        >
          <UserX className="size-5 shrink-0 text-primary" aria-hidden />
          <span className="flex-1">
            <strong className="tabular">{inactiveCount}</strong> {inactiveCount === 1 ? "socio" : "socios"} sin venir hace {INACTIVITY_DAYS}+ días: escríbeles por WhatsApp.
          </span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      )}

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Ingresos del mes</span>
            <TrendingUp className="size-4" aria-hidden />
          </div>
          <p className="tabular mt-2 font-display text-4xl text-primary">{formatCOP(figures.incomeMonth)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {figures.paymentsMonth} {figures.paymentsMonth === 1 ? "pago" : "pagos"}, sin contar migraciones ni anulados
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wider">Altas y bajas del mes</span>
            <span className="flex gap-2" aria-hidden>
              <UserPlus className="size-4" />
              <UserMinus className="size-4" />
            </span>
          </div>
          <p className="tabular mt-2 font-display text-4xl">
            <span className="text-success">+{figures.newMemberships}</span> <span className="text-muted-foreground">/</span>{" "}
            <span className="text-danger">−{figures.cancellations}</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Membresías nuevas y canceladas</p>
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader className="flex-row items-center justify-between gap-3">
          <CardTitle>Ingresos de hoy</CardTitle>
          <span className="tabular font-display text-3xl text-primary" aria-label={`${todayCheckIns.total} ingresos hoy`}>
            {todayCheckIns.total}
          </span>
        </CardHeader>
        <CardContent>
          {todayCheckIns.latest.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Aún no hay ingresos hoy.</p>
          ) : (
            <>
              <ul className="divide-y divide-border">
                {todayCheckIns.latest.map((c) => (
                  <li key={c.id}>
                    <Link href={`/panel/socios/${c.socio_id}`} className="flex items-center gap-3 py-3 hover:text-primary">
                      <span className="tabular w-16 shrink-0 text-sm text-muted-foreground">{formatTime(c.fecha_hora)}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{c.nombre}</span>
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
              {todayCheckIns.total > todayCheckIns.latest.length && (
                <p className="pt-3 text-xs text-muted-foreground">
                  Mostrando los últimos {todayCheckIns.latest.length} de {todayCheckIns.total} ingresos.
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {counts.total === 0 ? (
        <Card className="mt-6 border-dashed">
          <CardContent className="grid justify-items-center gap-4 py-12 text-center">
            <Users className="size-10 text-primary" aria-hidden />
            <div className="grid gap-1">
              <p className="font-display text-xl uppercase">Aún no hay socios</p>
              <p className="text-sm text-muted-foreground">
                {session.role === "admin"
                  ? "Carga la planilla actual desde Excel o registra el primero a mano."
                  : "Registra el primer socio o pídele al administrador que importe la planilla."}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {session.role === "admin" && (
                <Button asChild>
                  <Link href="/panel/socios/importar">Importar desde Excel</Link>
                </Button>
              )}
              <Button asChild variant="outline">
                <Link href="/panel/socios/nuevo">Registrar socio</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Por cobrar</CardTitle>
          </CardHeader>
          <CardContent>
            {toCollect.rows.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nadie tiene pagos por cobrar en este momento.</p>
            ) : (
              <>
                <ul className="divide-y divide-border">
                  {toCollect.rows.map((m) => {
                    const reminderDays = daysSinceReminder(m.ultimo_recordatorio, todayInBogota());
                    return (
                      <li key={m.id} className="grid gap-3 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
                        <Link href={`/panel/socios/${m.id}`} className="grid min-w-0 gap-1 hover:text-primary">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-medium">{m.nombre}</span>
                            <StatusBadge status={m.estado} />
                            {!m.autoriza_whatsapp && <Badge tone="warning">Sin autorización de WhatsApp</Badge>}
                          </span>
                          <span className="tabular text-xs text-muted-foreground">
                            {formatPhone(m.telefono)} · {m.plan_nombre}
                            {m.proximo_pago ? ` · paga el ${formatDate(m.proximo_pago)} (${dueText(m.dias_para_pago)})` : " · sin pagos registrados"}
                          </span>
                          <span className="text-xs text-muted-foreground">{reminderLabel(reminderDays)}</span>
                        </Link>
                        <PaymentReminderButton memberId={m.id} resend={wasRemindedRecently(reminderDays)} />
                      </li>
                    );
                  })}
                </ul>
                {toCollect.total > toCollect.rows.length && (
                  <p className="pt-3 text-xs text-muted-foreground">
                    Mostrando los {toCollect.rows.length} más urgentes de {toCollect.total}. Ve el resto en{" "}
                    <Link href="/panel/socios?estado=vencido" className="underline underline-offset-2 hover:text-foreground">
                      Vencidos
                    </Link>
                    ,{" "}
                    <Link href="/panel/socios?estado=pendiente_pago" className="underline underline-offset-2 hover:text-foreground">
                      Pendientes
                    </Link>{" "}
                    y{" "}
                    <Link href="/panel/socios?estado=por_vencer" className="underline underline-offset-2 hover:text-foreground">
                      Por vencer
                    </Link>
                    .
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
