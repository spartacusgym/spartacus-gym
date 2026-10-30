import { describe, expect, it } from "vitest";
import { daysSinceVisit, lastVisitBefore, monthLabel, relativeVisitText, totalLabel, weekLabel } from "./summary";

describe("daysSinceVisit", () => {
  it("is 0 for a visit earlier today in Colombia", () => {
    expect(daysSinceVisit("2026-10-30T15:00:00Z", "2026-10-30")).toBe(0);
  });

  it("counts Colombia days, not UTC days: 10:30 p. m. is still the previous day in UTC-5 terms", () => {
    // 2026-10-31T03:30Z is 22:30 on Oct 30 in Bogotá.
    expect(daysSinceVisit("2026-10-31T03:30:00Z", "2026-10-31")).toBe(1);
  });

  it("switches day exactly at midnight in Colombia (05:00 UTC)", () => {
    expect(daysSinceVisit("2026-10-30T05:00:00Z", "2026-10-30")).toBe(0);
    expect(daysSinceVisit("2026-10-30T04:59:00Z", "2026-10-30")).toBe(1);
  });

  it("crosses month and year boundaries", () => {
    expect(daysSinceVisit("2026-12-30T15:00:00Z", "2027-01-02")).toBe(3);
  });
});

describe("relativeVisitText", () => {
  it("speaks naturally for today, yesterday and days", () => {
    expect(relativeVisitText(0)).toBe("hoy");
    expect(relativeVisitText(1)).toBe("ayer");
    expect(relativeVisitText(3)).toBe("hace 3 días");
    expect(relativeVisitText(59)).toBe("hace 59 días");
  });

  it("switches to months from 60 days", () => {
    expect(relativeVisitText(60)).toBe("hace 2 meses");
    expect(relativeVisitText(100)).toBe("hace 3 meses");
  });
});

describe("lastVisitBefore", () => {
  it("returns the start of the day 6 days back, in Colombia time, for the 7-day filter", () => {
    expect(lastVisitBefore("2026-10-30")).toBe("2026-10-24T00:00:00-05:00");
  });

  it("agrees with daysSinceVisit at the boundary", () => {
    const cutoff = Date.parse(lastVisitBefore("2026-10-30"));
    // Oct 23, 23:59 in Bogotá: 7 days ago, flagged.
    expect(Date.parse("2026-10-24T04:59:00Z")).toBeLessThan(cutoff);
    expect(daysSinceVisit("2026-10-24T04:59:00Z", "2026-10-30")).toBe(7);
    // Oct 24, 00:00 in Bogotá: 6 days ago, not flagged.
    expect(Date.parse("2026-10-24T05:00:00Z")).not.toBeLessThan(cutoff);
    expect(daysSinceVisit("2026-10-24T05:00:00Z", "2026-10-30")).toBe(6);
  });

  it("crosses the year boundary", () => {
    expect(lastVisitBefore("2027-01-03")).toBe("2026-12-28T00:00:00-05:00");
  });
});

describe("labels", () => {
  it("shows the weekly limit for plans by days per week", () => {
    expect(weekLabel(2, { frecuencia: "dias_por_semana", dias_por_semana: 3 })).toBe("Esta semana: 2 de 3 días");
    expect(weekLabel(1, { frecuencia: "dias_por_semana", dias_por_semana: 1 })).toBe("Esta semana: 1 de 1 día");
  });

  it("shows no limit for every-day, schedule or missing plans", () => {
    expect(weekLabel(4, { frecuencia: "todos_los_dias", dias_por_semana: null })).toBe("Esta semana: 4 días");
    expect(weekLabel(1, { frecuencia: "horario", dias_por_semana: null })).toBe("Esta semana: 1 día");
    expect(weekLabel(0, null)).toBe("Esta semana: 0 días");
  });

  it("pluralizes month and total", () => {
    expect(monthLabel(1)).toBe("Este mes: 1 ingreso");
    expect(monthLabel(11)).toBe("Este mes: 11 ingresos");
    expect(totalLabel(1)).toBe("Total: 1 ingreso");
    expect(totalLabel(42)).toBe("Total: 42 ingresos");
  });
});
