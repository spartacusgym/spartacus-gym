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

  it("recognizes the national ID under its usual spreadsheet names", () => {
    for (const header of ["Documento", "Cédula", "CC", "No. Documento", "Número de documento", "Identificación", "C.C."]) {
      expect(autoMapColumns(["Nombre", "Celular", header]).documento, header).toBe(2);
    }
  });

  it("leaves a column about the fingerprint reader unmapped", () => {
    const mapping = autoMapColumns(["Nombre", "Celular", "Cédula", "ID huella"]);
    expect(mapping.documento).toBe(2);
    expect(Object.values(mapping)).not.toContain(3);
  });
});

