import { describe, expect, it } from "vitest";
import { assignMembershipSchema, cancelSchema, partnerError, paymentSchema } from "./schemas";

const SOCIO = "8872d2f8-6f16-4b2a-b109-234d7b1d373e";
const PLAN = "0b9d1c5e-6d3a-4a42-9a53-0e1a0c2d3e4f";
const OTHER = "f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a5b";

const assign = (overrides: Record<string, string> = {}) => ({
  socio_id: SOCIO,
  plan_id: PLAN,
  precio: "90.000",
  fecha_inicio: "2026-10-28",
  ...overrides,
});

describe("assignMembershipSchema", () => {
  it("parses the agreed price typed with separators", () => {
    const result = assignMembershipSchema.parse(assign());
    expect(result.precio).toBe(90000);
    expect(result.pareja_id).toBeNull();
    expect(result.pago).toBeNull();
  });

  it("requires a valid start date", () => {
    expect(assignMembershipSchema.safeParse(assign({ fecha_inicio: "2026-02-30" })).success).toBe(false);
    expect(assignMembershipSchema.safeParse(assign({ fecha_inicio: "28/10/2026" })).success).toBe(false);
  });

  it("adds the first payment only when the box is checked", () => {
    const withPayment = assignMembershipSchema.parse(assign({ con_pago: "on", pago_monto: "90000", pago_metodo: "efectivo", pago_referencia: " R-1 " }));
    expect(withPayment.pago).toEqual({ monto: 90000, metodo: "efectivo", referencia: "R-1" });

    const ignored = assignMembershipSchema.parse(assign({ pago_monto: "90000", pago_metodo: "efectivo" }));
    expect(ignored.pago).toBeNull();
  });

  it("reports the payment fields when the first payment is incomplete", () => {
    const result = assignMembershipSchema.safeParse(assign({ con_pago: "on", pago_monto: "", pago_metodo: "migracion" }));
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((i) => i.path[0]);
    expect(paths).toContain("pago_monto");
    expect(paths).toContain("pago_metodo");
  });

  it("keeps the partner id when present", () => {
    expect(assignMembershipSchema.parse(assign({ pareja_id: OTHER })).pareja_id).toBe(OTHER);
  });
});

describe("partnerError", () => {
  it("requires the companion for a 2-person plan", () => {
    expect(partnerError({ cupo_personas: 2 }, SOCIO, null)).toMatch(/necesita al acompañante/);
    expect(partnerError({ cupo_personas: 2 }, SOCIO, OTHER)).toBeNull();
  });

  it("rejects a companion on a 1-person plan", () => {
    expect(partnerError({ cupo_personas: 1 }, SOCIO, OTHER)).toMatch(/no admite/);
    expect(partnerError({ cupo_personas: 1 }, SOCIO, null)).toBeNull();
  });

  it("rejects the same person as companion", () => {
    expect(partnerError({ cupo_personas: 2 }, SOCIO, SOCIO)).toMatch(/otra persona/);
  });
});

describe("paymentSchema", () => {
  const base = { membresia_id: PLAN, monto: "90.000", metodo: "transferencia" };

  it("parses amount and method", () => {
    expect(paymentSchema.parse({ ...base, referencia: " 12345 " })).toMatchObject({ monto: 90000, metodo: "transferencia", referencia: "12345" });
  });

  it("does not accept the migration method", () => {
    expect(paymentSchema.safeParse({ ...base, metodo: "migracion" }).success).toBe(false);
  });

  it("rejects empty or non-numeric amounts", () => {
    expect(paymentSchema.safeParse({ ...base, monto: "" }).success).toBe(false);
    expect(paymentSchema.safeParse({ ...base, monto: "abc" }).success).toBe(false);
  });
});

describe("cancelSchema", () => {
  const schema = cancelSchema("2026-10-28");
  const base = { membresia_id: PLAN, fecha: "2026-10-28", motivo: "viaje" };

  it("accepts today and past dates with a known reason", () => {
    expect(schema.safeParse(base).success).toBe(true);
    expect(schema.safeParse({ ...base, fecha: "2026-10-01" }).success).toBe(true);
  });

  it("rejects future dates", () => {
    const result = schema.safeParse({ ...base, fecha: "2026-10-29" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/futura/);
  });

  it("requires a valid reason", () => {
    expect(schema.safeParse({ ...base, motivo: "nada" }).success).toBe(false);
  });
});
