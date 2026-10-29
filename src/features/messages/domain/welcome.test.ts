import { describe, expect, it } from "vitest";
import { firstName, renderWelcome, welcomeLink, welcomeTemplateSchema } from "./welcome";

const TEMPLATE =
  "¡Hola {nombre}! Bienvenido(a) a Spartacus Gym 💪 Tu plan {plan} ya está activo. Tu próxima fecha de pago es el {proximo_pago}.";

describe("renderWelcome", () => {
  it("fills the three variables with the first name", () => {
    expect(renderWelcome(TEMPLATE, { nombre: "Carlos Andrés Pérez", plan: "Plan Full", proximoPago: "28/11/2026" })).toBe(
      "¡Hola Carlos! Bienvenido(a) a Spartacus Gym 💪 Tu plan Plan Full ya está activo. Tu próxima fecha de pago es el 28/11/2026.",
    );
  });

  it("says the payment date is pending before the first payment", () => {
    expect(renderWelcome("Pago: {proximo_pago}", { nombre: "Ana", plan: "Plan Full", proximoPago: null })).toBe("Pago: por definir");
  });

  it("repeats a variable and leaves unknown placeholders untouched", () => {
    expect(renderWelcome("{nombre}, {nombre} {otra}", { nombre: "Ana Gómez", plan: "x", proximoPago: null })).toBe("Ana, Ana {otra}");
  });
});

describe("firstName", () => {
  it("returns the first word and tolerates extra spaces", () => {
    expect(firstName("  María  José Ruiz ")).toBe("María");
  });
});

describe("welcomeLink", () => {
  it("opens the member's chat with the encoded message", () => {
    expect(welcomeLink("+573001234567", "Hola Ana 💪")).toBe(`https://wa.me/573001234567?text=${encodeURIComponent("Hola Ana 💪")}`);
  });

  it("is null for an invalid phone", () => {
    expect(welcomeLink("123", "Hola")).toBeNull();
  });
});

describe("welcomeTemplateSchema", () => {
  it("requires the member's name variable", () => {
    expect(welcomeTemplateSchema.safeParse({ texto: "Bienvenido a Spartacus Gym, guerrero." }).success).toBe(false);
    expect(welcomeTemplateSchema.safeParse({ texto: "¡Hola {nombre}! Bienvenido a Spartacus Gym." }).success).toBe(true);
  });

  it("limits the length", () => {
    expect(welcomeTemplateSchema.safeParse({ texto: `{nombre} ${"a".repeat(600)}` }).success).toBe(false);
  });
});
