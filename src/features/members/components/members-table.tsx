import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatDate, formatPhone } from "@/shared/lib/format";
import type { SocioEstadoRow } from "@/shared/supabase/database.types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import { StatusBadge } from "./status-badge";

function dueText(m: SocioEstadoRow): string | null {
  if (m.dias_para_vencer === null) return null;
  if (m.dias_para_vencer < 0) return `hace ${-m.dias_para_vencer} d`;
  if (m.dias_para_vencer === 0) return "hoy";
  return `en ${m.dias_para_vencer} d`;
}

export function MembersTable({ members }: { members: SocioEstadoRow[] }) {
  return (
    <>
      {/* Phones: cards. */}
      <ul className="grid gap-2 sm:hidden">
        {members.map((m) => (
          <li key={m.id}>
            <Link
              href={`/socios/${m.id}`}
              className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors active:bg-accent"
            >
              <div className="grid min-w-0 flex-1 gap-1">
                <p className="truncate font-semibold">{m.nombre}</p>
                <p className="tabular text-sm text-muted-foreground">{formatPhone(m.telefono)}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <StatusBadge status={m.estado} active={m.activo} />
                  {m.plan_nombre && <span>{m.plan_nombre}</span>}
                  {m.fecha_vencimiento && <span>· vence {formatDate(m.fecha_vencimiento)}</span>}
                </div>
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
              <TableHead className="hidden lg:table-cell">Plan</TableHead>
              <TableHead>Vence</TableHead>
              <TableHead>Estado</TableHead>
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
                  <Link href={`/socios/${m.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                    {m.nombre}
                  </Link>
                  {m.convenio && <span className="ml-2 text-xs text-muted-foreground">Convenio</span>}
                </TableCell>
                <TableCell className="tabular whitespace-nowrap text-muted-foreground">{formatPhone(m.telefono)}</TableCell>
                <TableCell className="hidden text-muted-foreground lg:table-cell">{m.plan_nombre ?? "—"}</TableCell>
                <TableCell className="tabular whitespace-nowrap">
                  {formatDate(m.fecha_vencimiento)}
                  {dueText(m) && <span className="ml-1.5 text-xs text-muted-foreground">({dueText(m)})</span>}
                </TableCell>
                <TableCell>
                  <StatusBadge status={m.estado} active={m.activo} />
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
