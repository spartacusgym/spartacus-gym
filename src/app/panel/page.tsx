import { AlertTriangle, CalendarClock, ChevronRight, CircleSlash, Clock, IdCard, TrendingUp, UserCheck, UserMinus, UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requirePageAccess } from "@/features/auth/server/session";
import { StatusBadge } from "@/features/members/components/status-badge";
import { getMemberCounts } from "@/features/members/server/queries";
import { dueText } from "@/features/memberships/domain/periods";
import { getHomeFigures, listToCollect } from "@/features/memberships/server/queries";
import { formatCOP, formatDate, formatPhone, todayInBogota } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { PageHeader } from "@/shared/layout/page-header";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Inicio" };

export default async function HomePage() {
  const session = await requirePageAccess("/panel");
  const [counts, toCollect, figures] = await Promise.all([getMemberCounts(), listToCollect(), getHomeFigures(todayInBogota())]);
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
            {toCollect.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nadie tiene pagos por cobrar en este momento.</p>
            ) : (
              <ul className="divide-y divide-border">
                {toCollect.map((m) => (
                  <li key={m.id}>
                    <Link href={`/panel/socios/${m.id}`} className="flex items-center gap-3 py-3 hover:text-primary">
                      <div className="grid min-w-0 flex-1 gap-0.5">
                        <p className="truncate font-medium">{m.nombre}</p>
                        <p className="tabular text-xs text-muted-foreground">
                          {formatPhone(m.telefono)} · {m.plan_nombre}
                          {m.proximo_pago ? ` · paga el ${formatDate(m.proximo_pago)} (${dueText(m.dias_para_pago)})` : " · sin pagos registrados"}
                        </p>
                      </div>
                      <StatusBadge status={m.estado} />
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
