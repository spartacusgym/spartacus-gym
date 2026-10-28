import { describe, expect, it } from "vitest";
import { memberSchema } from "./schemas";

const base = { nombre: "ana gómez", telefono: "310 444 5566" };

describe("memberSchema", () => {
  it("normalizes name, phone, RH and weight", () => {
    const result = memberSchema.parse({ ...base, rh: "o positivo", peso_kg: "61,5", edad: "28", convenio: "on" });
    expect(result).toMatchObject({
      nombre: "Ana Gómez",
      telefono: "+573104445566",
      rh: "O+",
      peso_kg: 61.5,
      edad: 28,
      convenio: true,
      autoriza_datos: false,
      eps: null,
    });
  });

  it("requires name and a 10-digit phone", () => {
    const result = memberSchema.safeParse({ nombre: "A", telefono: "123" });
    expect(result.success).toBe(false);
    const fields = result.error?.issues.map((i) => i.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["nombre", "telefono"]));
  });

  it("rejects ages and weights out of range", () => {
    expect(memberSchema.safeParse({ ...base, edad: "5" }).success).toBe(false);
    expect(memberSchema.safeParse({ ...base, peso_kg: "500" }).success).toBe(false);
  });
});
