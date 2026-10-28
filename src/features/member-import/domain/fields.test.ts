import { describe, expect, it } from "vitest";
import { autoMapColumns, missingRequired } from "./fields";

describe("autoMapColumns", () => {
  it("maps the template headers one to one", () => {
    const mapping = autoMapColumns(["nombre", "telefono", "rh", "eps", "edad", "peso_kg", "plan"]);
    expect(mapping).toMatchObject({ nombre: 0, telefono: 1, rh: 2, eps: 3, edad: 4, peso_kg: 5, plan: 6, notas: null });
  });

  it("recognizes common spreadsheet headers regardless of case and accents", () => {
    const mapping = autoMapColumns(["Nombre Completo", "CELULAR", "Tipo de Sangre", "Peso (kg)", "Vence", "Observaciones"]);
    expect(mapping).toMatchObject({ nombre: 0, telefono: 1, rh: 2, peso_kg: 3, fecha_vencimiento: 4, notas: 5 });
    expect(missingRequired(mapping)).toEqual([]);
  });

  it("reports missing required columns and never reuses a column", () => {
    const mapping = autoMapColumns(["Nombre", "Nombres"]);
    expect(mapping.nombre).toBe(0);
    expect(missingRequired(mapping)).toEqual(["telefono"]);
  });
});
