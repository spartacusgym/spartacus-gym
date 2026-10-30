import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { INACTIVITY_DAYS } from "@/features/attendance/domain/summary";
import { requirePageAccess } from "@/features/auth/server/session";
import { ReactivationTemplateForm } from "@/features/messages/components/reactivation-template-form";
import { ReminderTemplateForm } from "@/features/messages/components/reminder-template-form";
import { WelcomeTemplateForm } from "@/features/messages/components/welcome-template-form";
import { getReactivationTemplate, getReminderTemplates, getWelcomeTemplate } from "@/features/messages/server/queries";
import { SiteForm } from "@/features/site/components/site-form";
import { getSiteForEdit } from "@/features/site/server/queries";
import { PageHeader } from "@/shared/layout/page-header";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Sitio web" };

export default async function SitePage() {
  await requirePageAccess("/panel/sitio");
  const [row, welcomeTemplate, reactivationTemplate, reminderTemplates] = await Promise.all([
    getSiteForEdit(),
    getWelcomeTemplate(),
    getReactivationTemplate(),
    getReminderTemplates(),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Sitio web"
        description="Lo que ven los visitantes. Los campos vacíos usan un texto por defecto o se ocultan de la página."
        actions={
          <Button asChild variant="outline">
            <a href="/" target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden />
              Ver sitio
            </a>
          </Button>
        }
      />
      <Card>
        <CardContent className="pt-5">
          <SiteForm
            saved={{
              whatsapp: row?.whatsapp ?? null,
              eslogan: row?.eslogan ?? null,
              sobre_nosotros: row?.sobre_nosotros ?? null,
              horario: row?.horario ?? null,
              direccion: row?.direccion ?? null,
              mapa_url: row?.mapa_url ?? null,
              instagram: row?.instagram ?? null,
              facebook: row?.facebook ?? null,
            }}
          />
        </CardContent>
      </Card>

      {welcomeTemplate !== null && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Plantilla de bienvenida</CardTitle>
            <CardDescription>El mensaje que recepción envía por WhatsApp al asignar la primera membresía.</CardDescription>
          </CardHeader>
          <CardContent>
            <WelcomeTemplateForm text={welcomeTemplate} />
          </CardContent>
        </Card>
      )}

      {reactivationTemplate !== null && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Plantilla para quien dejó de venir</CardTitle>
            <CardDescription>El mensaje de WhatsApp de la lista «Sin venir», para socios con {INACTIVITY_DAYS} o más días sin entrenar.</CardDescription>
          </CardHeader>
          <CardContent>
            <ReactivationTemplateForm text={reactivationTemplate} />
          </CardContent>
        </Card>
      )}

      {(reminderTemplates.recordatorio_por_vencer !== null || reminderTemplates.recordatorio_vencido !== null) && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Plantillas de recordatorio de pago</CardTitle>
            <CardDescription>
              Los mensajes de WhatsApp del botón «Recordar pago» en «Por cobrar» y en la ficha del socio. Se elige uno según su estado.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-8">
            {reminderTemplates.recordatorio_por_vencer !== null && (
              <ReminderTemplateForm kind="recordatorio_por_vencer" label="Para quien está por vencer" text={reminderTemplates.recordatorio_por_vencer} />
            )}
            {reminderTemplates.recordatorio_vencido !== null && (
              <ReminderTemplateForm kind="recordatorio_vencido" label="Para quien está vencido o pendiente de pago" text={reminderTemplates.recordatorio_vencido} />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
