import { describe, expect, it } from "vitest";
import { parseBenefits, planSchema } from "./schemas";

const base = {
  nombre: "Plan Full",
  precio: "90.000",
  duracion_meses: "1",
  cupo_personas: "1",
  frecuencia: "todos_los_dias",
  publico: "on",
  activo: "on",
};

function errorsFor(input: Record<string, string>) {
  const result = planSchema.safeParse(input);
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
}

describe("planSchema", () => {
  it("accepts an every-day plan and reads the price typed with dots", () => {
    const parsed = planSchema.parse({ ...base, descripcion: "Entra cualquier día.", beneficios: "Casillero\n\n  Duchas  \n" });
    expect(parsed).toMatchObject({
      nombre: "Plan Full",
      precio: 90000,
      duracion_meses: 1,
      cupo_personas: 1,
      frecuencia: "todos_los_dias",
      dias_por_semana: null,
      descripcion: "Entra cualquier día.",
      beneficios: ["Casillero", "Duchas"],
      publico: true,
      destacado: false,
      activo: true,
      orden: 0,
      horarios: [],
    });
  });

  it("requires the number of days for a days-per-week plan and ignores it for every-day plans", () => {
    expect(errorsFor({ ...base, frecuencia: "dias_por_semana" }).dias_por_semana).toBe("Indica cuántos días por semana.");
    expect(errorsFor({ ...base, frecuencia: "dias_por_semana", dias_por_semana: "7" }).dias_por_semana).toBe(
      "Los días por semana van de 1 a 6.",
    );
    expect(planSchema.parse({ ...base, frecuencia: "dias_por_semana", dias_por_semana: "3" }).dias_por_semana).toBe(3);
    expect(planSchema.parse({ ...base, dias_por_semana: "3" }).dias_por_semana).toBeNull();
  });

  it("needs at least one window for a special schedule and sorts its days", () => {
    expect(errorsFor({ ...base, frecuencia: "horario" }).horarios).toBe("Agrega al menos una franja de horario.");

    const horarios = JSON.stringify([{ dias: [5, 1, 3, 3], hora_inicio: "05:00", hora_fin: "08:00" }]);
    const parsed = planSchema.parse({ ...base, frecuencia: "horario", dias_por_semana: "3", horarios });
    expect(parsed.dias_por_semana).toBe(3);
    expect(parsed.horarios).toEqual([{ dias: [1, 3, 5], hora_inicio: "05:00", hora_fin: "08:00" }]);
  });

  it("rejects windows that end before they start or are not valid JSON", () => {
    const backwards = JSON.stringify([{ dias: [1], hora_inicio: "08:00", hora_fin: "05:00" }]);
    expect(errorsFor({ ...base, frecuencia: "horario", horarios: backwards }).horarios).toBe(
      "La hora de fin debe ser posterior a la de inicio.",
    );
    expect(errorsFor({ ...base, frecuencia: "horario", horarios: "{" }).horarios).toMatch(/No se pudieron leer/);
  });

  it("drops the windows of plans that are not special-schedule plans", () => {
    const horarios = JSON.stringify([{ dias: [1], hora_inicio: "05:00", hora_fin: "08:00" }]);
    expect(planSchema.parse({ ...base, horarios }).horarios).toEqual([]);
  });

  it("only lets a public, active plan be featured", () => {
    expect(planSchema.parse({ ...base, destacado: "on" }).destacado).toBe(true);
    expect(errorsFor({ ...base, destacado: "on", publico: "" }).destacado).toBeDefined();
    expect(errorsFor({ ...base, destacado: "on", activo: "" }).destacado).toBeDefined();
  });

  it("validates name, price, duration and capacity", () => {
    const errors = errorsFor({ ...base, nombre: "A", precio: "abc", duracion_meses: "13", cupo_personas: "3" });
    expect(errors.nombre).toBeDefined();
    expect(errors.precio).toBeDefined();
    expect(errors.duracion_meses).toBeDefined();
    expect(errors.cupo_personas).toBeDefined();
  });

  it("limits benefits to eight lines of 80 characters", () => {
    expect(errorsFor({ ...base, beneficios: Array.from({ length: 9 }, (_, i) => `Beneficio ${i}`).join("\n") }).beneficios).toBe(
      "Máximo 8 beneficios.",
    );
    expect(errorsFor({ ...base, beneficios: "x".repeat(81) }).beneficios).toBe("Cada beneficio admite hasta 80 caracteres.");
  });
});

describe("parseBenefits", () => {
  it("splits lines and drops blanks", () => {
    expect(parseBenefits("a\r\n\r\n b \n")).toEqual(["a", "b"]);
    expect(parseBenefits(undefined)).toEqual([]);
  });
});
