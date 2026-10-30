import { describe, expect, it } from "vitest";
import { clientIp } from "./client-ip";
import { describeCheckIn, parseCheckInResult } from "./check-in";

describe("describeCheckIn", () => {
  it("greets by first name and shows plan and next payment date", () => {
    const view = describeCheckIn({ resultado: "ok", nombre: "Brandon", plan: "Plan Full", proximo_pago: "2026-11-10", estado: "al_dia" });
    expect(view.tone).toBe("success");
    expect(view.title).toBe("Hola, Brandon. Bienvenido");
    expect(view.lines).toEqual(["Plan Full", "Tu próxima fecha de pago es el 10 de noviembre de 2026."]);
  });

  it("shows the days used on a plan limited per week", () => {
    const view = describeCheckIn({
      resultado: "ok",
      nombre: "Ana",
      plan: "Plan 3 veces por semana",
      proximo_pago: "2026-11-20",
      estado: "al_dia",
      dias_usados: 2,
      dias_plan: 3,
    });
    expect(view.lines).toContain("Llevas 2 de 3 días esta semana.");
  });

  it("adds a gentle reminder when the payment is close", () => {
    const view = describeCheckIn({ resultado: "ok", nombre: "Ana", plan: "Plan Full", proximo_pago: "2026-11-01", estado: "por_vencer" });
    expect(view.tone).toBe("success");
    expect(view.lines.at(-1)).toBe("Tu pago vence pronto: acércate a recepción para renovar.");
  });

  it("does not show days for plans without a weekly limit", () => {
    const view = describeCheckIn({ resultado: "ok", nombre: "Ana", plan: "Plan Full", proximo_pago: "2026-11-10", estado: "al_dia", dias_usados: null, dias_plan: null });
    expect(view.lines.join(" ")).not.toContain("Llevas");
  });

  it("uses the agreed texts when the person cannot enter", () => {
    expect(describeCheckIn({ resultado: "no_encontrado" })).toMatchObject({ tone: "danger", title: "No encontramos tu documento.", lines: ["Acércate a recepción."] });
    expect(describeCheckIn({ resultado: "sin_membresia" }).title).toBe("No tienes una membresía activa.");
    expect(describeCheckIn({ resultado: "pago_pendiente" })).toMatchObject({
      tone: "warning",
      title: "Tienes un pago pendiente o aún no has cancelado tu membresía.",
      lines: ["Una vez pagues, vuelve a registrar tu ingreso."],
    });
    expect(describeCheckIn({ resultado: "limite_semanal" })).toMatchObject({ title: "Ya superaste los días de tu plan.", lines: ["Vuelve la próxima semana."] });
    expect(describeCheckIn({ resultado: "ya_registrado" }).title).toBe("Ya registraste tu ingreso hoy.");
    expect(describeCheckIn({ resultado: "demasiados" }).lines).toEqual(["Espera un minuto e inténtalo de nuevo."]);
  });

  it("never mentions data beyond what the person may see", () => {
    const text = JSON.stringify(describeCheckIn({ resultado: "no_encontrado" }));
    expect(text).not.toMatch(/\d{5,}/);
  });
});

describe("parseCheckInResult", () => {
  it("accepts a well-formed answer", () => {
    expect(parseCheckInResult({ resultado: "ok", nombre: "Ana", plan: "Plan Full", proximo_pago: "2026-11-10", estado: "al_dia", dias_usados: null, dias_plan: null })).toMatchObject({
      resultado: "ok",
      nombre: "Ana",
    });
    expect(parseCheckInResult({ resultado: "no_encontrado" })).toEqual({ resultado: "no_encontrado" });
  });

  it("rejects anything else", () => {
    expect(parseCheckInResult(null)).toBeNull();
    expect(parseCheckInResult({ resultado: "hackeado" })).toBeNull();
    expect(parseCheckInResult("ok")).toBeNull();
  });
});

describe("clientIp", () => {
  const headers = (values: Record<string, string>) => ({ get: (name: string) => values[name] ?? null });

  it("takes the first forwarded address", () => {
    expect(clientIp(headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
  });

  it("falls back to x-real-ip and then to a shared bucket", () => {
    expect(clientIp(headers({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(clientIp(headers({}))).toBe("local");
  });
});
