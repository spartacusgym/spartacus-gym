import { describe, expect, it } from "vitest";
import { INACTIVITY_DAYS, lastVisitBefore } from "@/features/attendance/domain/summary";
import {
  contactLabel,
  daysSinceContact,
  needsContact,
  reactivationLink,
  reactivationTemplateSchema,
  renderReactivation,
  wasContactedRecently,
} from "./reactivation";

const TEMPLATE = "Hola {nombre}, ¿hace cuánto no entrenas? ¡Vuelve al Gym! Te esperamos de nuevo en Spartacus Gym.";

describe("renderReactivation", () => {
  it("greets with the first name only", () => {
    expect(renderReactivation(TEMPLATE, "Brandon Cortes Grajales")).toBe(
      "Hola Brandon, ¿hace cuánto no entrenas? ¡Vuelve al Gym! Te esperamos de nuevo en Spartacus Gym.",
    );
  });

  it("leaves unknown placeholders untouched", () => {
    expect(renderReactivation("{nombre} {plan}", "Ana Gómez")).toBe("Ana {plan}");
  });
});

describe("reactivationTemplateSchema", () => {
  it("requires {nombre}", () => {
    expect(reactivationTemplateSchema.safeParse({ texto: "Vuelve al gimnasio, te esperamos." }).success).toBe(false);
    expect(reactivationTemplateSchema.safeParse({ texto: TEMPLATE }).success).toBe(true);
  });
});

describe("reactivationLink", () => {
  it("opens the member's chat with the encoded message", () => {
    const link = reactivationLink("+573207562717", "Hola Ana, ¿vuelves?");
    expect(link).toBe(`https://wa.me/573207562717?text=${encodeURIComponent("Hola Ana, ¿vuelves?")}`);
  });

  it("returns null for an invalid phone", () => {
    expect(reactivationLink("123", "Hola")).toBeNull();
  });
});

describe("last contact", () => {
  const today = "2026-10-30";

  it("is null when the member was never contacted", () => {
    expect(daysSinceContact(null, today)).toBeNull();
    expect(contactLabel(null)).toBe("Sin contactar");
    expect(needsContact(null)).toBe(true);
  });

  it("counts Colombia days since the message", () => {
    expect(daysSinceContact("2026-10-29T15:00:00Z", today)).toBe(1);
    expect(daysSinceContact("2026-10-30T03:00:00Z", today)).toBe(1);
  });

  it("labels the contact in plain Spanish", () => {
    expect(contactLabel(0)).toBe("Último contacto: hoy");
    expect(contactLabel(1)).toBe("Último contacto: ayer");
    expect(contactLabel(5)).toBe("Último contacto: hace 5 días");
  });

  it("mutes the button for 6 days and frees it from day 7", () => {
    expect(wasContactedRecently(0)).toBe(true);
    expect(wasContactedRecently(6)).toBe(true);
    expect(wasContactedRecently(7)).toBe(false);
    expect(needsContact(6)).toBe(false);
    expect(needsContact(7)).toBe(true);
  });
});

describe("inactivity definition shared with the members list", () => {
  const today = "2026-10-30";
  const cutoff = Date.parse(lastVisitBefore(today, INACTIVITY_DAYS));
  // A visit at noon in Colombia (17:00 UTC), N days before today.
  const visitNoon = (daysAgo: number) => Date.parse(`2026-10-${String(30 - daysAgo).padStart(2, "0")}T17:00:00Z`);

  it("does not list a visit 6 days ago, lists 7 and 8", () => {
    expect(visitNoon(6) < cutoff).toBe(false);
    expect(visitNoon(7) < cutoff).toBe(true);
    expect(visitNoon(8) < cutoff).toBe(true);
  });
});
