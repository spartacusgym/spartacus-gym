import { Plus, Search, Upload } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requirePageAccess } from "@/features/auth/server/session";
import { MembersTable } from "@/features/members/components/members-table";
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

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string; estado?: string }> }) {
  const session = await requirePageAccess("/panel/socios");
  const { q = "", estado } = await searchParams;
  const status = parseStatusFilter(estado);
  const members = await listMembers({ q: q.slice(0, 60), status });

  const hrefFor = (s: StatusFilter) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (s !== "todos") params.set("estado", s);
    const query = params.toString();
    return query ? `/panel/socios?${query}` : "/panel/socios";
  };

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
      </form>

      <nav aria-label="Filtrar por estado" className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {STATUS_FILTERS.map((s) => (
          <Link
            key={s}
            href={hrefFor(s)}
            aria-current={s === status ? "page" : undefined}
            className={cn(
              "flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
              s === status ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:border-muted-foreground hover:text-foreground",
            )}
          >
            {FILTER_LABEL[s]}
          </Link>
        ))}
      </nav>

      {members.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {q ? `No hay socios que coincidan con «${q}».` : "No hay socios en este filtro."}
        </div>
      ) : (
        <MembersTable members={members} />
      )}
    </>
  );
}
