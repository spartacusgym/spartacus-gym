import { z } from "zod";
import { normalizePhone } from "@/features/members/domain/normalize";

/** Only https links are ever stored: they end up in `href`, so other schemes (javascript:, data:) must not get through. */
export function normalizeHttpsUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text.replace(/^http:\/\//i, "https://") : `https://${text}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === "https:" && url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

function socialProfile(hosts: string[], profileBase: string, handlePattern: RegExp, message: string) {
  return z
    .string()
    .trim()
    .max(200, "Máximo 200 caracteres.")
    .optional()
    .transform((value, ctx) => {
      if (!value) return null;
      const handle = value.replace(/^@/, "");
      if (!/[/:]/.test(handle) && handlePattern.test(handle)) return `${profileBase}${handle}`;
      const url = normalizeHttpsUrl(value);
      const host = url ? new URL(url).hostname.replace(/^www\./, "") : null;
      if (url && host && hosts.some((h) => host === h || host.endsWith(`.${h}`))) return url;
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    });
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .optional()
    .transform((v) => v || null);

/** Website content form (PRD §4 M2). Empty fields are stored as null and replaced by defaults or hidden on the page. */
export const siteSchema = z.object({
  whatsapp: z
    .string()
    .optional()
    .transform((value, ctx) => {
      if (!value?.trim()) return null;
      const phone = normalizePhone(value);
      if (!phone) {
        ctx.addIssue({ code: "custom", message: "Escribe un celular colombiano de 10 dígitos." });
        return z.NEVER;
      }
      return phone;
    }),
  eslogan: optionalText(120),
  sobre_nosotros: optionalText(1000),
  horario: optionalText(400),
  direccion: optionalText(200),
  mapa_url: z
    .string()
    .trim()
    .max(500, "Máximo 500 caracteres.")
    .optional()
    .transform((value, ctx) => {
      if (!value) return null;
      const url = normalizeHttpsUrl(value);
      if (!url) {
        ctx.addIssue({ code: "custom", message: "Pega el enlace de Google Maps (empieza por https://)." });
        return z.NEVER;
      }
      return url;
    }),
  instagram: socialProfile(["instagram.com"], "https://www.instagram.com/", /^[A-Za-z0-9._]{1,30}$/, "Escribe tu @usuario de Instagram o el enlace del perfil."),
  facebook: socialProfile(["facebook.com", "fb.com"], "https://www.facebook.com/", /^[A-Za-z0-9.-]{5,50}$/, "Escribe el nombre de tu página de Facebook o el enlace."),
});

export type SiteInput = z.output<typeof siteSchema>;
