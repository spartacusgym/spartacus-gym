import { describe, expect, it } from "vitest";
import { canAccess, isPublicPath } from "./route-access";

describe("route access", () => {
  it("only the sign-in page is public", () => {
    expect(isPublicPath("/ingresar")).toBe(true);
    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/socios")).toBe(false);
  });

  it("admin opens everything", () => {
    for (const path of ["/", "/socios", "/socios/importar", "/usuarios", "/configuracion"]) {
      expect(canAccess("admin", path)).toBe(true);
    }
  });

  it("reception works with members but cannot import, manage users or configure", () => {
    expect(canAccess("recepcion", "/")).toBe(true);
    expect(canAccess("recepcion", "/socios")).toBe(true);
    expect(canAccess("recepcion", "/socios/nuevo")).toBe(true);
    expect(canAccess("recepcion", "/socios/importar")).toBe(false);
    expect(canAccess("recepcion", "/socios/importar/plantilla")).toBe(false);
    expect(canAccess("recepcion", "/usuarios")).toBe(false);
    expect(canAccess("recepcion", "/configuracion/planes")).toBe(false);
  });

  it("does not treat lookalike prefixes as admin areas", () => {
    expect(canAccess("recepcion", "/usuarios-x")).toBe(true);
  });
});
