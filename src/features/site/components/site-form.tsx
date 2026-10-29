"use client";

import { Loader2, Save } from "lucide-react";
import { useActionState } from "react";
import { idleState } from "@/shared/lib/action-state";
import { useActionToast } from "@/shared/lib/use-action-toast";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input, Textarea } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { SITE_DEFAULTS } from "../domain/content";
import { saveSite } from "../server/actions";

export interface SiteFormValues {
  whatsapp: string | null;
  eslogan: string | null;
  sobre_nosotros: string | null;
  horario: string | null;
  direccion: string | null;
  mapa_url: string | null;
  instagram: string | null;
  facebook: string | null;
}

export function SiteForm({ saved }: { saved: SiteFormValues }) {
  const [state, formAction, pending] = useActionState(saveSite, idleState);
  useActionToast(state);
  const errors = state.fieldErrors ?? {};

  /** After a failed submit, show what the admin typed instead of the saved values. */
  const text = (name: keyof SiteFormValues) => state.values?.[name] ?? saved[name]?.toString() ?? "";
  const whatsapp = state.values?.whatsapp ?? saved.whatsapp?.replace(/^\+57/, "") ?? "";
  const field = (name: string) => ({ id: name, name, "aria-invalid": Boolean(errors[name]), "aria-describedby": `${name}-error` });

  return (
    <form action={formAction} className="grid gap-6" noValidate>
      <section className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="whatsapp">WhatsApp del gimnasio</Label>
          <Input {...field("whatsapp")} defaultValue={whatsapp} inputMode="tel" placeholder="300 123 4567" autoComplete="off" />
          <p className="text-xs text-muted-foreground">Todos los botones de contacto del sitio abren este número. Sin número, los botones no se muestran.</p>
          <FieldError id="whatsapp-error" errors={errors.whatsapp} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="eslogan">Eslogan de la portada</Label>
          <Input {...field("eslogan")} defaultValue={text("eslogan")} placeholder={SITE_DEFAULTS.eslogan} maxLength={120} />
          <FieldError id="eslogan-error" errors={errors.eslogan} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="sobre_nosotros">Sobre el gimnasio</Label>
          <Textarea {...field("sobre_nosotros")} defaultValue={text("sobre_nosotros")} placeholder={SITE_DEFAULTS.sobre_nosotros} rows={4} maxLength={1000} />
          <FieldError id="sobre_nosotros-error" errors={errors.sobre_nosotros} />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="horario">Horario</Label>
          <Textarea {...field("horario")} defaultValue={text("horario")} placeholder={"Lunes a viernes: 5:00 a. m. – 9:00 p. m.\nSábados: 7:00 a. m. – 1:00 p. m."} rows={3} maxLength={400} />
          <FieldError id="horario-error" errors={errors.horario} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="direccion">Dirección</Label>
          <Input {...field("direccion")} defaultValue={text("direccion")} maxLength={200} />
          <FieldError id="direccion-error" errors={errors.direccion} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="mapa_url">Enlace de Google Maps</Label>
          <Input {...field("mapa_url")} defaultValue={text("mapa_url")} inputMode="url" placeholder="https://maps.app.goo.gl/…" />
          <FieldError id="mapa_url-error" errors={errors.mapa_url} />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="instagram">Instagram</Label>
          <Input {...field("instagram")} defaultValue={text("instagram")} placeholder="@spartacusgym" autoComplete="off" />
          <FieldError id="instagram-error" errors={errors.instagram} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="facebook">Facebook</Label>
          <Input {...field("facebook")} defaultValue={text("facebook")} placeholder="https://www.facebook.com/…" autoComplete="off" />
          <FieldError id="facebook-error" errors={errors.facebook} />
        </div>
      </section>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {pending ? "Guardando…" : "Guardar sitio"}
        </Button>
      </div>
    </form>
  );
}
