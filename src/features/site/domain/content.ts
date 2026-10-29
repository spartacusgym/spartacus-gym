import type { SitioRow } from "@/shared/supabase/database.types";

/** The website content with every optional field already resolved: the page never has to guess what is missing. */
export interface SiteContent {
  whatsapp: string | null;
  eslogan: string;
  sobre_nosotros: string;
  horario: string | null;
  direccion: string | null;
  mapa_url: string | null;
  instagram: string | null;
  facebook: string | null;
}

export const SITE_DEFAULTS = {
  eslogan: "Fuerza, disciplina y constancia.",
  sobre_nosotros:
    "Spartacus Gym es un gimnasio para quienes entrenan en serio. Elige el plan que se ajuste a tu ritmo y escríbenos por WhatsApp: te ayudamos a inscribirte.",
} as const;

/** Three reasons shown next to the "about" text (PRD §4 M1). Fixed copy, not editable from the panel. */
export const ABOUT_REASONS = [
  { title: "Un plan para tu ritmo", text: "Entrena todos los días o los días que puedas, en el horario que más te acomode." },
  { title: "Precios claros", text: "Cada plan muestra su valor y lo que incluye, sin letra pequeña." },
  { title: "Empieza hoy", text: "Te atendemos por WhatsApp para resolver tus dudas y dejarte inscrito." },
] as const;

const clean = (value: string | null | undefined) => value?.trim() || null;

export function resolveSite(row: Partial<SitioRow> | null | undefined): SiteContent {
  return {
    whatsapp: clean(row?.whatsapp),
    eslogan: clean(row?.eslogan) ?? SITE_DEFAULTS.eslogan,
    sobre_nosotros: clean(row?.sobre_nosotros) ?? SITE_DEFAULTS.sobre_nosotros,
    horario: clean(row?.horario),
    direccion: clean(row?.direccion),
    mapa_url: clean(row?.mapa_url),
    instagram: clean(row?.instagram),
    facebook: clean(row?.facebook),
  };
}
