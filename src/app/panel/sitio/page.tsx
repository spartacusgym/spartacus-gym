import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { requirePageAccess } from "@/features/auth/server/session";
import { WelcomeTemplateForm } from "@/features/messages/components/welcome-template-form";
import { getWelcomeTemplate } from "@/features/messages/server/queries";
import { SiteForm } from "@/features/site/components/site-form";
import { getSiteForEdit } from "@/features/site/server/queries";
import { PageHeader } from "@/shared/layout/page-header";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Sitio web" };

export default async function SitePage() {
  await requirePageAccess("/panel/sitio");
  const [row, welcomeTemplate] = await Promise.all([getSiteForEdit(), getWelcomeTemplate()]);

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
    </div>
  );
}
