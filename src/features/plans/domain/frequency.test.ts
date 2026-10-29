import { describe, expect, it } from "vitest";
import { durationLabel, formatDays, formatTimeRange, frequencyText } from "./frequency";

describe("formatDays", () => {
  it("collapses runs of three or more days", () => {
    expect(formatDays([1, 2, 3, 4, 5])).toBe("Lun–Vie");
    expect(formatDays([1, 2, 3])).toBe("Lun–Mié");
  });

  it("lists isolated or paired days", () => {
    expect(formatDays([1, 3, 5])).toBe("Lun, Mié, Vie");
    expect(formatDays([6, 7])).toBe("Sáb, Dom");
    expect(formatDays([6])).toBe("Sáb");
  });

  it("combines a run with the rest and ignores order and duplicates", () => {
    expect(formatDays([7, 5, 4, 3, 2, 1, 5])).toBe("Lun–Vie, Dom");
  });

  it("names the whole week", () => {
    expect(formatDays([1, 2, 3, 4, 5, 6, 7])).toBe("Todos los días");
  });
});

describe("formatTimeRange", () => {
  it("shares the period when both times fall in the same half of the day", () => {
    expect(formatTimeRange("05:00", "08:00")).toBe("5:00–8:00 a. m.");
    expect(formatTimeRange("13:30:00", "20:00:00")).toBe("1:30–8:00 p. m.");
  });

  it("writes both periods when the window crosses noon", () => {
    expect(formatTimeRange("08:00", "12:00")).toBe("8:00 a. m.–12:00 p. m.");
    expect(formatTimeRange("05:00", "13:00")).toBe("5:00 a. m.–1:00 p. m.");
  });

  it("handles midnight", () => {
    expect(formatTimeRange("00:00", "06:00")).toBe("12:00–6:00 a. m.");
  });
});

describe("frequencyText", () => {
  it("every day", () => {
    expect(frequencyText({ frecuencia: "todos_los_dias", dias_por_semana: null, horarios: [] })).toBe("Todos los días");
  });

  it("days per week, singular and plural", () => {
    expect(frequencyText({ frecuencia: "dias_por_semana", dias_por_semana: 3, horarios: [] })).toBe("3 días por semana");
    expect(frequencyText({ frecuencia: "dias_por_semana", dias_por_semana: 1, horarios: [] })).toBe("1 día por semana");
  });

  it("special schedule with one or several windows", () => {
    const early = { dias: [1, 2, 3, 4, 5], hora_inicio: "05:00:00", hora_fin: "08:00:00" };
    const saturday = { dias: [6], hora_inicio: "08:00:00", hora_fin: "12:00:00" };
    expect(frequencyText({ frecuencia: "horario", dias_por_semana: null, horarios: [early] })).toBe("Lun–Vie · 5:00–8:00 a. m.");
    expect(frequencyText({ frecuencia: "horario", dias_por_semana: null, horarios: [early, saturday] })).toBe(
      "Lun–Vie · 5:00–8:00 a. m.; Sáb · 8:00 a. m.–12:00 p. m.",
    );
  });

  it("combines a schedule with a weekly limit", () => {
    const early = { dias: [1, 2, 3, 4, 5], hora_inicio: "05:00", hora_fin: "08:00" };
    expect(frequencyText({ frecuencia: "horario", dias_por_semana: 3, horarios: [early] })).toBe(
      "3 días por semana · Lun–Vie · 5:00–8:00 a. m.",
    );
  });

  it("falls back to a generic label when a schedule plan has no windows yet", () => {
    expect(frequencyText({ frecuencia: "horario", dias_por_semana: null, horarios: [] })).toBe("Horario especial");
  });
});

describe("durationLabel", () => {
  it("is 'mes' for one month and counts months otherwise", () => {
    expect(durationLabel(1)).toBe("mes");
    expect(durationLabel(3)).toBe("3 meses");
  });
});
