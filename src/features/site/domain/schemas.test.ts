import { describe, expect, it } from "vitest";
import { resolveSite, SITE_DEFAULTS } from "./content";
import { normalizeHttpsUrl, siteSchema } from "./schemas";

function errorsFor(input: Record<string, string>) {
  const result = siteSchema.safeParse(input);
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
}

describe("normalizeHttpsUrl", () => {
  it("keeps https links and upgrades http", () => {
    expect(normalizeHttpsUrl("https://maps.app.goo.gl/abc")).toBe("https://maps.app.goo.gl/abc");
    expect(normalizeHttpsUrl("http://www.google.com/maps/place/x")).toBe("https://www.google.com/maps/place/x");
  });

  it("adds the scheme when it is missing", () => {
    expect(normalizeHttpsUrl("www.google.com/maps")).toBe("https://www.google.com/maps");
  });

  it("rejects other schemes and non-links", () => {
    expect(normalizeHttpsUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeHttpsUrl("data:text/html,<b>x</b>")).toBeNull();
    expect(normalizeHttpsUrl("ftp://example.com")).toBeNull();
    expect(normalizeHttpsUrl("no es un enlace")).toBeNull();
    expect(normalizeHttpsUrl("")).toBeNull();
  });
});

describe("siteSchema", () => {
  it("stores empty fields as null", () => {
    const parsed = siteSchema.parse({ whatsapp: "", eslogan: " ", mapa_url: "", instagram: "", facebook: "" });
    expect(Object.values(parsed).every((v) => v === null)).toBe(true);
  });

  it("normalizes the WhatsApp number to +57 and rejects the wrong length", () => {
    expect(siteSchema.parse({ whatsapp: "300 123 4567" }).whatsapp).toBe("+573001234567");
    expect(errorsFor({ whatsapp: "12345" }).whatsapp).toBeDefined();
  });

  it("turns a handle into a profile link and accepts profile URLs of the right network", () => {
    expect(siteSchema.parse({ instagram: "@spartacus_gym" }).instagram).toBe("https://www.instagram.com/spartacus_gym");
    expect(siteSchema.parse({ instagram: "https://instagram.com/spartacus_gym/" }).instagram).toBe("https://instagram.com/spartacus_gym/");
    expect(siteSchema.parse({ facebook: "spartacusgym" }).facebook).toBe("https://www.facebook.com/spartacusgym");
    expect(siteSchema.parse({ facebook: "https://www.facebook.com/spartacusgym" }).facebook).toBe("https://www.facebook.com/spartacusgym");
  });

  it("rejects links to another site in the social fields", () => {
    expect(errorsFor({ instagram: "https://example.com/spartacus" }).instagram).toBeDefined();
    expect(errorsFor({ facebook: "https://evil.example/facebook.com" }).facebook).toBeDefined();
    expect(errorsFor({ instagram: "javascript:alert(1)" }).instagram).toBeDefined();
  });

  it("rejects a map link that is not https", () => {
    expect(errorsFor({ mapa_url: "javascript:alert(1)" }).mapa_url).toBeDefined();
    expect(siteSchema.parse({ mapa_url: "https://maps.app.goo.gl/abc" }).mapa_url).toBe("https://maps.app.goo.gl/abc");
  });

  it("limits text lengths", () => {
    expect(errorsFor({ eslogan: "x".repeat(121) }).eslogan).toBeDefined();
    expect(errorsFor({ sobre_nosotros: "x".repeat(1001) }).sobre_nosotros).toBeDefined();
  });
});

describe("resolveSite", () => {
  it("falls back to the defaults when the row is missing or empty", () => {
    for (const row of [null, undefined, {}, { eslogan: "  ", sobre_nosotros: null }]) {
      const site = resolveSite(row);
      expect(site.eslogan).toBe(SITE_DEFAULTS.eslogan);
      expect(site.sobre_nosotros).toBe(SITE_DEFAULTS.sobre_nosotros);
      expect(site.whatsapp).toBeNull();
      expect(site.direccion).toBeNull();
    }
  });

  it("keeps what the admin wrote", () => {
    const site = resolveSite({ whatsapp: "+573001234567", eslogan: "Ven a entrenar", horario: "Lun–Vie 5 a. m. – 9 p. m." });
    expect(site).toMatchObject({ whatsapp: "+573001234567", eslogan: "Ven a entrenar", horario: "Lun–Vie 5 a. m. – 9 p. m." });
  });
});
