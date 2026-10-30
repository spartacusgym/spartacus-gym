import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { daysSinceVisit, relativeVisitText } from "@/features/attendance/domain/summary";
import { dueText } from "@/features/memberships/domain/periods";
import { formatDate, formatPhone, todayInBogota } from "@/shared/lib/format";
import type { SocioEstadoRow } from "@/shared/supabase/database.types";
import { Badge } from "@/shared/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import { StatusBadge } from "./status-badge";

/** Last visit date with «hace 3 días» underneath; «Sin datos» (not «nunca») when no check-in has been recorded. */
function LastVisit({ iso, today }: { iso: string | null; today: string }) {
  if (!iso) return <span className="text-muted-foreground">Sin datos</span>;
  return (
    <span className="grid">
      <span className="tabular">{formatDate(todayInBogota(new Date(iso)))}</span>
      <span className="text-xs text-muted-foreground">{relativeVisitText(daysSinceVisit(iso, today))}</span>
    </span>
  );
}

export function MembersTable({ members }: { members: SocioEstadoRow[] }) {
  const today = todayInBogota();
  return (
    <>
      {/* Phones: cards. */}
      <ul className="grid gap-2 sm:hidden">
        {members.map((m) => (
          <li key={m.id}>
            <Link
              href={`/panel/socios/${m.id}`}
              className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors active:bg-accent"
            >
              <div className="grid min-w-0 flex-1 gap-1">
                <p className="truncate font-semibold">{m.nombre}</p>
                <p className="tabular text-sm text-muted-foreground">{formatPhone(m.telefono)}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <StatusBadge status={m.estado} active={m.activo} />
                  {!m.documento && <Badge tone="warning">Sin documento</Badge>}
                  {m.plan_nombre && <span>{m.plan_nombre}</span>}
                  {m.proximo_pago && <span>· paga el {formatDate(m.proximo_pago)}</span>}
                </div>
                <p className="text-xs text-muted-foreground">
                  Última visita:{" "}
                  {m.ultima_asistencia ? relativeVisitText(daysSinceVisit(m.ultima_asistencia, today)) : "sin datos"}
                </p>
              </div>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>

      {/* Tablets and up: table. */}
      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Nombre</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead className="hidden md:table-cell">Documento</TableHead>
              <TableHead className="hidden lg:table-cell">Plan</TableHead>
              <TableHead>Próximo pago</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="hidden md:table-cell">Última visita</TableHead>
              <TableHead className="hidden xl:table-cell">RH</TableHead>
              <TableHead className="w-10">
                <span className="sr-only">Abrir</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((m) => (
              <TableRow key={m.id} className="group relative">
                <TableCell className="font-medium">
                  <Link href={`/panel/socios/${m.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                    {m.nombre}
                  </Link>
                  {m.convenio && <span className="ml-2 text-xs text-muted-foreground">Convenio</span>}
                </TableCell>
                <TableCell className="tabular whitespace-nowrap text-muted-foreground">{formatPhone(m.telefono)}</TableCell>
                <TableCell className="tabular hidden whitespace-nowrap md:table-cell">
                  {m.documento ?? <Badge tone="warning">Sin documento</Badge>}
                </TableCell>
                <TableCell className="hidden text-muted-foreground lg:table-cell">{m.plan_nombre ?? "—"}</TableCell>
                <TableCell className="tabular whitespace-nowrap">
                  {formatDate(m.proximo_pago)}
                  {dueText(m.dias_para_pago) && <span className="ml-1.5 text-xs text-muted-foreground">({dueText(m.dias_para_pago)})</span>}
                </TableCell>
                <TableCell>
                  <StatusBadge status={m.estado} active={m.activo} />
                </TableCell>
                <TableCell className="hidden whitespace-nowrap md:table-cell">
                  <LastVisit iso={m.ultima_asistencia} today={today} />
                </TableCell>
                <TableCell className="hidden text-muted-foreground xl:table-cell">{m.rh ?? "—"}</TableCell>
                <TableCell>
                  <ChevronRight className="size-4 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
