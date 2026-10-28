import { AlertTriangle, CalendarClock, ChevronRight, CircleSlash, UserCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requirePageAccess } from "@/features/auth/server/session";
import { StatusBadge } from "@/features/members/components/status-badge";
import { getMemberCounts, listExpiringSoon } from "@/features/members/server/queries";
import { formatDate, formatPhone } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { PageHeader } from "@/shared/layout/page-header";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Inicio" };

export default async function HomePage() {
  const session = await requirePageAccess("/");
  const [counts, expiring] = await Promise.all([getMemberCounts(), listExpiringSoon()]);
  const firstName = session.name.split(" ")[0];

  const tiles = [
    { label: "Socios activos", value: counts.total, icon: Users, href: "/socios", tone: "text-foreground" },
    { label: "Al día", value: counts.activo, icon: UserCheck, href: "/socios?estado=activo", tone: "text-success" },
    { label: "Por vencer", value: counts.por_vencer, icon: CalendarClock, href: "/socios?estado=por_vencer", tone: "text-primary" },
    { label: "Vencidos", value: counts.vencido, icon: AlertTriangle, href: "/socios?estado=vencido", tone: "text-danger" },
  ];

  return (
    <>
      <PageHeader title={`Hola, ${firstName}`} description="Así está el gimnasio hoy." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
                  <Link href="/socios/importar">Importar desde Excel</Link>
                </Button>
              )}
              <Button asChild variant="outline">
                <Link href="/socios/nuevo">Registrar socio</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="mt-6">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Por cobrar</CardTitle>
            {counts.sin_plan > 0 && (
              <Link href="/socios?estado=sin_plan" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                <CircleSlash className="size-3.5" aria-hidden />
                {counts.sin_plan} sin plan
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {expiring.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nadie vence en los próximos días. 💪</p>
            ) : (
              <ul className="divide-y divide-border">
                {expiring.map((m) => (
                  <li key={m.id}>
                    <Link href={`/socios/${m.id}`} className="flex items-center gap-3 py-3 hover:text-primary">
                      <div className="grid min-w-0 flex-1 gap-0.5">
                        <p className="truncate font-medium">{m.nombre}</p>
                        <p className="tabular text-xs text-muted-foreground">
                          {formatPhone(m.telefono)} · {m.plan_nombre} · vence {formatDate(m.fecha_vencimiento)}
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
