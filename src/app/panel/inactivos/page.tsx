import { Info, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { daysSinceVisit, INACTIVITY_DAYS, relativeVisitText } from "@/features/attendance/domain/summary";
import { requirePageAccess } from "@/features/auth/server/session";
import { StatusBadge } from "@/features/members/components/status-badge";
import { ReactivationButton } from "@/features/messages/components/reactivation-button";
import { contactLabel, daysSinceContact, wasContactedRecently } from "@/features/messages/domain/reactivation";
import { countMembersWithoutAttendance, listInactiveMembers } from "@/features/messages/server/queries";
import { formatDate, formatPhone, todayInBogota } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { PageHeader } from "@/shared/layout/page-header";
import { Badge } from "@/shared/ui/badge";
import { Input } from "@/shared/ui/input";

export const metadata: Metadata = { title: "Sin venir" };

/** The «Sin contactar» filter travels in the URL as `contacto=sin`. */
const UNCONTACTED_PARAM = "sin";

export default async function InactiveMembersPage({ searchParams }: { searchParams: Promise<{ q?: string; contacto?: string }> }) {
  await requirePageAccess("/panel/inactivos");
  const { q = "", contacto } = await searchParams;
  const uncontacted = contacto === UNCONTACTED_PARAM;
  const [members, noData] = await Promise.all([
    listInactiveMembers({ q: q.slice(0, 60), uncontacted }),
    countMembersWithoutAttendance(),
  ]);
  const today = todayInBogota();

  const toggleHref = (() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (!uncontacted) params.set("contacto", UNCONTACTED_PARAM);
    const query = params.toString();
    return query ? `/panel/inactivos?${query}` : "/panel/inactivos";
  })();

  const chip = (active: boolean) =>
    cn(
      "flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
      active ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:border-muted-foreground hover:text-foreground",
    );

  return (
    <>
      <PageHeader
        title="Sin venir"
        description={`${members.length} ${members.length === 1 ? "socio lleva" : "socios llevan"} ${INACTIVITY_DAYS}+ días sin entrenar, del que lleva más tiempo al que lleva menos.`}
      />

      <form className="relative mb-4" role="search">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" defaultValue={q} placeholder="Buscar por nombre, celular o documento" className="pl-9" aria-label="Buscar socio" />
        {uncontacted && <input type="hidden" name="contacto" value={UNCONTACTED_PARAM} />}
      </form>

      <div className="mb-5">
        <Link href={toggleHref} aria-current={uncontacted ? "true" : undefined} className={cn(chip(uncontacted), "w-fit")}>
          Sin contactar
        </Link>
      </div>

      {members.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {q
            ? `No hay socios que coincidan con «${q}».`
            : uncontacted
              ? "Ya escribiste a todos en la última semana."
              : `Nadie con membresía lleva ${INACTIVITY_DAYS}+ días sin venir.`}
        </div>
      ) : (
        <ul className="grid gap-2">
          {members.map((m) => {
            const visitDays = m.ultima_asistencia ? daysSinceVisit(m.ultima_asistencia, today) : 0;
            const contactDays = daysSinceContact(m.ultimo_contacto, today);
            return (
              <li key={m.id} className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="grid min-w-0 gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/panel/socios/${m.id}`} className="truncate font-semibold hover:text-primary">
                      {m.nombre}
                    </Link>
                    <StatusBadge status={m.estado} />
                    {!m.autoriza_whatsapp && <Badge tone="warning">Sin autorización de WhatsApp</Badge>}
                  </div>
                  <p className="tabular text-sm text-muted-foreground">
                    {formatPhone(m.telefono)}
                    {m.plan_nombre && <span> · {m.plan_nombre}</span>}
                  </p>
                  <p className="text-sm">
                    Última visita: <span className="tabular">{m.ultima_asistencia ? formatDate(todayInBogota(new Date(m.ultima_asistencia))) : "—"}</span>{" "}
                    <span className="text-muted-foreground">· {relativeVisitText(visitDays)}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">{contactLabel(contactDays)}</p>
                </div>
                <ReactivationButton memberId={m.id} resend={wasContactedRecently(contactDays)} />
              </li>
            );
          })}
        </ul>
      )}

      {noData.total > 0 && (
        <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {noData.total} {noData.total === 1 ? "socio activo no tiene" : "socios activos no tienen"} ingresos registrados, así que no aparecen aquí: sin datos no es lo mismo que sin venir.
            {noData.sinDocumento > 0 && ` ${noData.sinDocumento} de ellos no ${noData.sinDocumento === 1 ? "tiene" : "tienen"} documento y no pueden registrar su ingreso.`}
          </span>
        </p>
      )}
    </>
  );
}
