import type { Metadata } from "next";
import { ROLE_LABEL } from "@/features/auth/domain/route-access";
import { requirePageAccess } from "@/features/auth/server/session";
import { CreateStaffForm } from "@/features/users/components/create-staff-form";
import { StaffRowActions } from "@/features/users/components/staff-row-actions";
import { listStaff } from "@/features/users/server/queries";
import { formatDateTime } from "@/shared/lib/format";
import { PageHeader } from "@/shared/layout/page-header";
import { Badge } from "@/shared/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Usuarios" };

export default async function UsersPage() {
  const session = await requirePageAccess("/panel/usuarios");
  const staff = await listStaff();

  return (
    <>
      <PageHeader title="Usuarios" description="Personal con acceso a la app. No hay registro público: solo tú creas cuentas." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <ul className="grid content-start gap-3">
          {staff.map((u) => (
            <li key={u.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="grid gap-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {u.nombre}
                  <Badge tone={u.rol === "admin" ? "warning" : "neutral"}>{ROLE_LABEL[u.rol]}</Badge>
                  {!u.activo && <Badge tone="danger">Desactivado</Badge>}
                </p>
                <p className="text-sm text-muted-foreground">
                  {u.usuario && <span className="font-medium text-foreground">{u.usuario} · </span>}
                  {u.email}
                </p>
                <p className="text-xs text-muted-foreground">
                  Último ingreso: {u.ultimoIngreso ? formatDateTime(u.ultimoIngreso) : "nunca"}
                </p>
              </div>
              <StaffRowActions id={u.id} active={u.activo} isSelf={u.id === session.userId} username={u.usuario} />
            </li>
          ))}
        </ul>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Nuevo usuario</CardTitle>
            <CardDescription>Recepción registra socios y consulta estados; no importa ni configura.</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateStaffForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
