import { describe, expect, it } from "vitest";
import { addMonths, computePaymentPeriod, dueText, monthRange, nextPaymentDate } from "./periods";

describe("addMonths", () => {
  it("adds calendar months", () => {
    expect(addMonths("2026-10-10", 1)).toBe("2026-11-10");
    expect(addMonths("2026-11-10", 3)).toBe("2027-02-10");
  });

  it("crosses the year boundary", () => {
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
  });

  it("clamps to the last day of shorter months like Postgres", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
  });
});

describe("computePaymentPeriod", () => {
  const base = { fechaInicio: "2026-10-10", duracionMeses: 1 };

  it("starts the first payment on the membership start date (10/10 → 09/11)", () => {
    expect(computePaymentPeriod({ ...base, pagadoHasta: null, hoy: "2026-10-10" })).toEqual({ desde: "2026-10-10", hasta: "2026-11-09" });
  });

  it("keeps the first payment on the start date even when it is paid later", () => {
    expect(computePaymentPeriod({ ...base, pagadoHasta: null, hoy: "2026-10-20" })).toEqual({ desde: "2026-10-10", hasta: "2026-11-09" });
  });

  it("starts the next payment the day after the last paid period (10/11 → 09/12)", () => {
    expect(computePaymentPeriod({ ...base, pagadoHasta: "2026-11-09", hoy: "2026-11-05" })).toEqual({ desde: "2026-11-10", hasta: "2026-12-09" });
  });

  it("starts on the payment date when the member is already overdue", () => {
    expect(computePaymentPeriod({ ...base, pagadoHasta: "2026-10-17", hoy: "2026-10-28" })).toEqual({ desde: "2026-10-28", hasta: "2026-11-27" });
  });

  it("does not count the payment day as overdue when it is the next payment date", () => {
    expect(computePaymentPeriod({ ...base, pagadoHasta: "2026-11-09", hoy: "2026-11-10" })).toEqual({ desde: "2026-11-10", hasta: "2026-12-09" });
  });

  it("covers the plan duration in months", () => {
    expect(computePaymentPeriod({ fechaInicio: "2026-10-10", pagadoHasta: null, duracionMeses: 3, hoy: "2026-10-10" })).toEqual({
      desde: "2026-10-10",
      hasta: "2027-01-09",
    });
  });
});

describe("nextPaymentDate", () => {
  it("is the day after the last covered day", () => {
    expect(nextPaymentDate("2026-11-09")).toBe("2026-11-10");
    expect(nextPaymentDate("2026-12-31")).toBe("2027-01-01");
  });

  it("is null before the first payment", () => {
    expect(nextPaymentDate(null)).toBeNull();
  });
});

describe("dueText", () => {
  it("describes days until the payment or of delay", () => {
    expect(dueText(0)).toBe("hoy");
    expect(dueText(1)).toBe("en 1 día");
    expect(dueText(3)).toBe("en 3 días");
    expect(dueText(-1)).toBe("hace 1 día");
    expect(dueText(-10)).toBe("hace 10 días");
    expect(dueText(null)).toBeNull();
  });
});

describe("monthRange", () => {
  it("returns the first and last day of the month", () => {
    expect(monthRange("2026-10-28")).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(monthRange("2026-02-03")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthRange("2028-02-15")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });
});
