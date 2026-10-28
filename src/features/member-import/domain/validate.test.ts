import { describe, expect, it } from "vitest";
import { parseSheetDate } from "./dates";
import { autoMapColumns } from "./fields";
import { matchPlan, summarize, validateRows, type PlanOption } from "./validate";

const plans: PlanOption[] = [
  { id: "p-full", nombre: "Plan Full", duracion_dias: 30 },
  { id: "p-3x", nombre: "Plan 3 veces por semana", duracion_dias: 30 },
  { id: "p-pareja", nombre: "Plan Pareja", duracion_dias: 30 },
];

const headers = ["Nombre", "Celular", "RH", "Peso", "Plan", "Fecha inicio", "Vence", "Autoriza datos"];
const mapping = autoMapColumns(headers);

describe("parseSheetDate", () => {
  it.each([
    ["2026-10-01", "2026-10-01"],
    ["01/10/2026", "2026-10-01"],
    ["1-10-26", "2026-10-01"],
    [46296, "2026-10-01"],
  ])("%s → %s", (raw, expected) => expect(parseSheetDate(raw)).toBe(expected));

  it.each(["31/02/2026", "13/13/2026", "mañana", 12])("rejects %s", (raw) => expect(parseSheetDate(raw)).toBeNull());
});

describe("matchPlan", () => {
  it("matches ignoring case and accents, and unique partial names", () => {
    expect(matchPlan("plan full", plans)?.id).toBe("p-full");
    expect(matchPlan("PAREJA", plans)?.id).toBe("p-pareja");
    expect(matchPlan("plan", plans)).toBeNull(); // ambiguous
    expect(matchPlan("Spinning", plans)).toBeNull();
  });
});

describe("validateRows", () => {
  it("normalizes a complete row and computes the expiry from the plan", () => {
    const [row] = validateRows([["juan pérez", "300 123 4567", "o+", "72,5", "full", "01/10/2026", null, "sí"]], mapping, plans);
    expect(row.status).toBe("ready");
    expect(row.rowNumber).toBe(2);
    expect(row.member).toMatchObject({
      nombre: "Juan Pérez",
      telefono: "+573001234567",
      rh: "O+",
      peso_kg: 72.5,
      plan_id: "p-full",
      fecha_inicio: "2026-10-01",
      fecha_vencimiento: "2026-10-31",
      autoriza_datos: true,
    });
  });

  it("rejects rows without name or with an invalid phone, and duplicated phones inside the file", () => {
    const rows = validateRows(
      [
        ["", "3001234567"],
        ["Ana", "12345"],
        ["Luis", "3109998877"],
        ["Luis bis", "+57 310 999 8877"],
      ],
      mapping,
      plans,
    );
    expect(rows.map((r) => r.status)).toEqual(["error", "error", "ready", "error"]);
    expect(rows[3].errors[0]).toContain("fila 4");
    expect(rows[1].member).toBeNull();
  });

  it("keeps the member but warns about optional data it cannot use", () => {
    const [row] = validateRows([["Ana", "3104445566", "Z+", "pesado", "Spinning", "ayer", null, "tal vez"]], mapping, plans);
    expect(row.status).toBe("warning");
    expect(row.warnings).toHaveLength(5);
    expect(row.member).toMatchObject({ rh: null, peso_kg: null, plan_id: null, fecha_vencimiento: null, autoriza_datos: false });
  });

  it("skips fully blank rows and summarizes", () => {
    const rows = validateRows([["Ana", "3104445566"], [null, ""], ["", null]], mapping, plans);
    expect(summarize(rows)).toEqual({ total: 1, ready: 1, warning: 0, error: 0 });
  });
});
