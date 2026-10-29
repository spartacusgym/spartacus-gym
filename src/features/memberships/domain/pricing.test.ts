import { describe, expect, it } from "vitest";
import { bulkPriceSchema, bulkPriceSummary, defaultEffectiveDate, entryInForce, priceChangeSchema, priceInForce, scheduledChange, type PriceEntry } from "./pricing";

const TODAY = "2026-10-28";
const MEMBERSHIP = "8872d2f8-6f16-4b2a-b109-234d7b1d373e";
const PLAN = "0b9d1c5e-6d3a-4a42-9a53-0e1a0c2d3e4f";
const OTHER = "f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a5b";

const entry = (precio: number, vigente_desde: string, creado_en = `${vigente_desde}T10:00:00Z`): PriceEntry => ({ precio, vigente_desde, creado_en });

describe("defaultEffectiveDate", () => {
  it("starts on the next payment so the paid period keeps its price", () => {
    expect(defaultEffectiveDate("2026-11-10", TODAY)).toBe("2026-11-10");
  });

  it("falls back to today when the member is overdue, unpaid, or pays today", () => {
    expect(defaultEffectiveDate("2026-10-01", TODAY)).toBe(TODAY);
    expect(defaultEffectiveDate(TODAY, TODAY)).toBe(TODAY);
    expect(defaultEffectiveDate(null, TODAY)).toBe(TODAY);
  });
});

describe("priceInForce", () => {
  const history = [entry(90_000, "2026-09-10"), entry(100_000, "2026-12-10")];

  it("returns the latest price dated on or before the day", () => {
    expect(priceInForce(history, "2026-09-10")).toBe(90_000);
    expect(priceInForce(history, "2026-12-09")).toBe(90_000);
    expect(priceInForce(history, "2026-12-10")).toBe(100_000);
  });

  it("uses the price agreed on assignment before the membership starts", () => {
    expect(priceInForce(history, "2026-09-09")).toBe(90_000);
    expect(priceInForce([], "2026-09-09")).toBeNull();
  });

  it("lets the most recently saved row win when two share a date", () => {
    const tied = [entry(90_000, "2026-12-10", "2026-10-28T10:00:00Z"), entry(95_000, "2026-12-10", "2026-10-29T10:00:00Z")];
    expect(priceInForce(tied, "2026-12-10")).toBe(95_000);
  });
});

describe("entryInForce", () => {
  it("picks the first row when the membership has not started, and the latest started row otherwise", () => {
    const rows = [entry(80_000, "2026-12-01"), entry(75_000, "2026-10-29")];
    expect(entryInForce(rows, TODAY)?.precio).toBe(75_000);
    expect(entryInForce(rows, "2026-12-01")?.precio).toBe(80_000);
  });
});

describe("scheduledChange", () => {
  it("reports the next price that differs from today's", () => {
    const history = [entry(90_000, "2026-09-10"), entry(100_000, "2026-12-10")];
    expect(scheduledChange(history, TODAY)?.precio).toBe(100_000);
  });

  it("does not report the initial price of a membership that starts in the future as a change", () => {
    expect(scheduledChange([entry(75_000, "2026-10-29")], TODAY)).toBeNull();
    expect(scheduledChange([entry(75_000, "2026-10-29"), entry(80_000, "2026-12-01")], TODAY)?.precio).toBe(80_000);
  });

  it("is empty when nothing is scheduled or the scheduled price is the same", () => {
    expect(scheduledChange([entry(90_000, "2026-09-10")], TODAY)).toBeNull();
    expect(scheduledChange([entry(90_000, "2026-09-10"), entry(90_000, "2026-12-10")], TODAY)).toBeNull();
  });
});

describe("priceChangeSchema", () => {
  const input = (overrides: Record<string, string> = {}) => ({
    membresia_id: MEMBERSHIP,
    precio: "100.000",
    vigente_desde: "2026-11-10",
    motivo: "aumento_de_costos",
    ...overrides,
  });

  it("parses the price typed with separators and an optional detail", () => {
    const result = priceChangeSchema(TODAY).parse(input({ detalle: " Subió el arriendo " }));
    expect(result.precio).toBe(100_000);
    expect(result.detalle).toBe("Subió el arriendo");
  });

  it("accepts today but never a past date", () => {
    expect(priceChangeSchema(TODAY).safeParse(input({ vigente_desde: TODAY })).success).toBe(true);
    expect(priceChangeSchema(TODAY).safeParse(input({ vigente_desde: "2026-10-27" })).success).toBe(false);
  });

  it("rejects dates more than a year ahead", () => {
    expect(priceChangeSchema(TODAY).safeParse(input({ vigente_desde: "2027-10-29" })).success).toBe(true);
    expect(priceChangeSchema(TODAY).safeParse(input({ vigente_desde: "2027-11-01" })).success).toBe(false);
  });

  it("requires a valid price and a reason from the list", () => {
    expect(priceChangeSchema(TODAY).safeParse(input({ precio: "" })).success).toBe(false);
    expect(priceChangeSchema(TODAY).safeParse(input({ precio: "-5" })).success).toBe(false);
    expect(priceChangeSchema(TODAY).safeParse(input({ motivo: "capricho" })).success).toBe(false);
  });
});

describe("bulkPriceSchema", () => {
  const input = (overrides: Record<string, unknown> = {}) => ({
    plan_id: PLAN,
    precio: "100000",
    vigente_desde: "2026-11-01",
    motivo: "aumento_de_costos",
    confirmado: "si",
    ...overrides,
  });

  it("keeps the catalog update off unless the box is checked, and lists the excluded memberships", () => {
    expect(bulkPriceSchema(TODAY).parse(input()).actualizar_catalogo).toBe(false);
    const checked = bulkPriceSchema(TODAY).parse(input({ actualizar_catalogo: "on", excluir: [OTHER] }));
    expect(checked.actualizar_catalogo).toBe(true);
    expect(checked.excluir).toEqual([OTHER]);
  });

  it("refuses a request that skipped the confirmation step", () => {
    expect(bulkPriceSchema(TODAY).safeParse(input({ confirmado: undefined })).success).toBe(false);
    expect(bulkPriceSchema(TODAY).safeParse(input({ confirmado: "no" })).success).toBe(false);
  });

  it("rejects an excluded id that is not a uuid", () => {
    expect(bulkPriceSchema(TODAY).safeParse(input({ excluir: ["no-es-uuid"] })).success).toBe(false);
  });
});

describe("bulkPriceSummary", () => {
  const memberships = [
    { id: "a", precio: 90_000 },
    { id: "b", precio: 90_000 },
    { id: "c", precio: 100_000 },
    { id: "d", precio: 80_000 },
  ];

  it("counts who changes, who is skipped and what changes per month", () => {
    const summary = bulkPriceSummary(memberships, 100_000, new Set(["b"]), 1);
    expect(summary).toEqual({ affected: 2, unchanged: 1, excluded: 1, monthlyDelta: 30_000 });
  });

  it("spreads the difference over the plan duration", () => {
    expect(bulkPriceSummary([{ id: "a", precio: 90_000 }], 120_000, new Set(), 3).monthlyDelta).toBe(10_000);
  });

  it("shows a negative delta for a discount and zero when nothing changes", () => {
    expect(bulkPriceSummary(memberships, 70_000, new Set(), 1).monthlyDelta).toBe(-80_000);
    expect(bulkPriceSummary([{ id: "a", precio: 90_000 }], 90_000, new Set(), 1)).toEqual({ affected: 0, unchanged: 1, excluded: 0, monthlyDelta: 0 });
  });
});
