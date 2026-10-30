import { describe, expect, it } from "vitest";
import { canAccess, isPublicPath } from "./route-access";

describe("route access", () => {
  it("only the website, the sign-in page, the check-in screen and the crawler files are public", () => {
    for (const path of ["/", "/ingresar", "/ingreso", "/politica-de-datos", "/robots.txt", "/sitemap.xml"]) expect(isPublicPath(path)).toBe(true);
    for (const path of ["/panel", "/panel/socios", "/panel/planes", "/socios", "/ingreso/otro", "/ingresos"]) expect(isPublicPath(path)).toBe(false);
  });

  it("admin opens everything", () => {
    for (const path of ["/panel", "/panel/socios", "/panel/socios/importar", "/panel/usuarios", "/panel/planes", "/panel/sitio"]) {
      expect(canAccess("admin", path)).toBe(true);
    }
  });

  it("reception works with members but cannot import, manage users, plans or the website", () => {
    expect(canAccess("recepcion", "/panel")).toBe(true);
    expect(canAccess("recepcion", "/panel/socios")).toBe(true);
    expect(canAccess("recepcion", "/panel/socios/nuevo")).toBe(true);
    expect(canAccess("recepcion", "/panel/socios/importar")).toBe(false);
    expect(canAccess("recepcion", "/panel/socios/importar/plantilla")).toBe(false);
    expect(canAccess("recepcion", "/panel/usuarios")).toBe(false);
    expect(canAccess("recepcion", "/panel/planes")).toBe(false);
    expect(canAccess("recepcion", "/panel/planes/nuevo")).toBe(false);
    expect(canAccess("recepcion", "/panel/sitio")).toBe(false);
  });

  it("does not treat lookalike prefixes as admin areas", () => {
    expect(canAccess("recepcion", "/panel/usuarios-x")).toBe(true);
  });
});
