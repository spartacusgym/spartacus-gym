import { Plus, Search, Upload } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requirePageAccess } from "@/features/auth/server/session";
import { INACTIVITY_DAYS } from "@/features/attendance/domain/summary";
import { MembersTable } from "@/features/members/components/members-table";
import { AWAY_PARAM, parseAway, parseSort, SORT_LABEL, SORT_OPTIONS, type MemberSort } from "@/features/members/domain/list-options";
import { parseStatusFilter, STATUS_FILTERS, type StatusFilter } from "@/features/members/domain/status";
import { listMembers } from "@/features/members/server/queries";
import { cn } from "@/shared/lib/utils";
import { PageHeader } from "@/shared/layout/page-header";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

export const metadata: Metadata = { title: "Socios" };

const FILTER_LABEL: Record<StatusFilter, string> = {
  todos: "Todos",
  al_dia: "Al día",
  por_vencer: "Por vencer",
  vencido: "Vencidos",
  pendiente_pago: "Pendientes",
  sin_membresia: "Sin membresía",
  inactivos: "Inactivos",
  sin_documento: "Sin documento",
};

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; estado?: string; orden?: string; visita?: string }>;
}) {
  const session = await requirePageAccess("/panel/socios");
  const { q = "", estado, orden, visita } = await searchParams;
  const status = parseStatusFilter(estado);
  const sort = parseSort(orden);
  const away = parseAway(visita);
  const members = await listMembers({ q: q.slice(0, 60), status, sort, away });

  // Every link keeps the other filters: search, status, order and the «sin venir» toggle.
  const hrefFor = (next: { status?: StatusFilter; sort?: MemberSort; away?: boolean }) => {
    const s = next.status ?? status;
    const o = next.sort ?? sort;
    const a = next.away ?? away;
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (s !== "todos") params.set("estado", s);
    if (o !== "nombre") params.set("orden", o);
    if (a) params.set("visita", AWAY_PARAM);
    const query = params.toString();
    return query ? `/panel/socios?${query}` : "/panel/socios";
  };

  const chip = (active: boolean) =>
    cn(
      "flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
      active ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:border-muted-foreground hover:text-foreground",
    );

  return (
    <>
      <PageHeader
        title="Socios"
        description={`${members.length} ${members.length === 1 ? "socio" : "socios"}${members.length === 500 ? " (mostrando los primeros 500)" : ""}`}
        actions={
          <>
            {session.role === "admin" && (
              <Button asChild variant="outline">
                <Link href="/panel/socios/importar">
                  <Upload aria-hidden />
                  Importar Excel
                </Link>
              </Button>
            )}
            <Button asChild>
              <Link href="/panel/socios/nuevo">
                <Plus aria-hidden />
                Nuevo socio
              </Link>
            </Button>
          </>
        }
      />

      <form className="relative mb-4" role="search">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" defaultValue={q} placeholder="Buscar por nombre, celular o documento" className="pl-9" aria-label="Buscar socio" />
        {status !== "todos" && <input type="hidden" name="estado" value={status} />}
        {sort !== "nombre" && <input type="hidden" name="orden" value={sort} />}
        {away && <input type="hidden" name="visita" value={AWAY_PARAM} />}
      </form>

      <nav aria-label="Filtrar por estado" className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {STATUS_FILTERS.map((s) => (
          <Link key={s} href={hrefFor({ status: s })} aria-current={s === status ? "page" : undefined} className={chip(s === status)}>
            {FILTER_LABEL[s]}
          </Link>
        ))}
      </nav>

      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href={hrefFor({ away: !away })} aria-current={away ? "true" : undefined} className={chip(away)}>
          Sin venir hace {INACTIVITY_DAYS}+ días
        </Link>
        <nav aria-label="Ordenar" className="flex items-center gap-2 overflow-x-auto text-sm">
          <span className="text-muted-foreground">Ordenar:</span>
          {SORT_OPTIONS.map((o) => (
            <Link
              key={o}
              href={hrefFor({ sort: o })}
              aria-current={o === sort ? "true" : undefined}
              className={cn("shrink-0 rounded-md px-2 py-1.5 transition-colors", o === sort ? "bg-accent font-semibold text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {SORT_LABEL[o]}
            </Link>
          ))}
        </nav>
      </div>

      {members.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {q ? `No hay socios que coincidan con «${q}».` : away ? `Nadie con membresía activa lleva ${INACTIVITY_DAYS}+ días sin venir.` : "No hay socios en este filtro."}
        </div>
      ) : (
        <MembersTable members={members} />
      )}
    </>
  );
}
