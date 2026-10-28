import { ArrowLeft, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requirePageAccess } from "@/features/auth/server/session";
import { MemberForm } from "@/features/members/components/member-form";
import { StatusBadge } from "@/features/members/components/status-badge";
import { ToggleActiveButton } from "@/features/members/components/toggle-active-button";
import { updateMember } from "@/features/members/server/actions";
import { getMember, getWeightHistory } from "@/features/members/server/queries";
import { formatDate, formatDateTime, formatPhone } from "@/shared/lib/format";
import { PageHeader } from "@/shared/layout/page-header";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Socio" };

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requirePageAccess(`/socios/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();

  const [member, weights] = await Promise.all([getMember(id), getWeightHistory(id)]);
  if (!member) notFound();

  const whatsapp = `https://wa.me/${member.telefono.replace("+", "")}`;

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/socios" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Socios
      </Link>
      <PageHeader
        title={member.nombre}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={member.estado} active={member.activo} />
            <span className="tabular">{formatPhone(member.telefono)}</span>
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
            {session.role === "admin" && <ToggleActiveButton id={member.id} active={member.activo} name={member.nombre} />}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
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

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Membresía</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {member.plan_nombre ? (
                <>
                  <Row label="Plan" value={member.plan_nombre} />
                  <Row label="Inicio" value={formatDate(member.fecha_inicio)} />
                  <Row label="Vence" value={formatDate(member.fecha_vencimiento)} />
                </>
              ) : (
                <p className="text-muted-foreground">Sin plan asignado. La asignación y los pagos llegan en la fase 2.</p>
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
