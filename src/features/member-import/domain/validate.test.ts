import { describe, expect, it } from "vitest";
import { parseSheetDate } from "./dates";
import { autoMapColumns } from "./fields";
import { matchPlan, summarize, validateRows, type PlanOption } from "./validate";

const plans: PlanOption[] = [
  { id: "p-full", nombre: "Plan Full", duracion_meses: 1 },
  { id: "p-3x", nombre: "Plan 3 veces por semana", duracion_meses: 1 },
  { id: "p-pareja", nombre: "Plan Pareja", duracion_meses: 1 },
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

  it("derives the start date from the expiry, and covers several months for longer plans", () => {
    const [fromExpiry] = validateRows([["Ana", "3104445566", null, null, "full", null, "09/11/2026", null]], mapping, plans);
    expect(fromExpiry.member).toMatchObject({ fecha_inicio: "2026-10-10", fecha_vencimiento: "2026-11-09" });

    const quarterly = [{ id: "p-trim", nombre: "Plan Trimestral", duracion_meses: 3 }];
    const [row] = validateRows([["Luis", "3109998877", null, null, "trimestral", "10/10/2026", null, null]], mapping, quarterly);
    expect(row.member).toMatchObject({ fecha_inicio: "2026-10-10", fecha_vencimiento: "2027-01-09" });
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

describe("validateRows · documento", () => {
  const withDocument = autoMapColumns(["Nombre", "Celular", "Cédula"]);
  const run = (rows: (string | number | null)[][]) => validateRows(rows, withDocument, plans);

  it("normalizes the document, including dots and numeric cells", () => {
    const [dotted, numeric] = run([
      ["Ana", "3104445566", "1.032.456.789"],
      ["Luis", "3109998877", 52987654],
    ]);
    expect(dotted.member?.documento).toBe("1032456789");
    expect(numeric.member?.documento).toBe("52987654");
    expect(dotted.status).toBe("ready");
  });

  it("keeps the row when the document is malformed or missing, with a warning only when it was malformed", () => {
    const [bad, blank] = run([
      ["Ana", "3104445566", "12ab"],
      ["Luis", "3109998877", ""],
    ]);
    expect(bad.status).toBe("warning");
    expect(bad.warnings.join(" ")).toContain("Documento");
    expect(bad.member?.documento).toBeNull();
    expect(blank.status).toBe("ready");
    expect(blank.member?.documento).toBeNull();
  });

  it("rejects a document repeated inside the file", () => {
    const [first, second] = run([
      ["Ana", "3104445566", "1032456789"],
      ["Luis", "3109998877", "1032456789"],
    ]);
    expect(first.status).toBe("ready");
    expect(second.status).toBe("error");
    expect(second.errors[0]).toContain("fila 2");
    expect(second.member).toBeNull();
  });

  it("works without a document column", () => {
    const [row] = validateRows([["Ana", "3104445566"]], autoMapColumns(["Nombre", "Celular"]), plans);
    expect(row.member?.documento).toBeNull();
  });
});

