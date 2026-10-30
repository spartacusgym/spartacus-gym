import { describe, expect, it } from "vitest";
import {
  REMINDER_COOLDOWN_DAYS,
  byUrgency,
  daysSinceReminder,
  dueDate,
  formatDayMonth,
  reminderKindFor,
  reminderLabel,
  reminderLink,
  reminderTemplateSchema,
  renderReminder,
  wasRemindedRecently,
} from "./payment-reminder";

const TODAY = "2026-11-02";
const UPCOMING = "Hola {nombre}, tu {plan} vence el {fecha}. Recuerda renovarlo para seguir entrenando. ¡Te esperamos en Spartacus Gym!";
const OVERDUE = "Hola {nombre}, tu {plan} por {monto} venció el {fecha}. ¡Te esperamos en Spartacus Gym!";

describe("reminderKindFor", () => {
  it("uses the upcoming template for por_vencer", () => {
    expect(reminderKindFor("por_vencer")).toBe("recordatorio_por_vencer");
  });

  it("uses the overdue template for vencido and pendiente_pago", () => {
    expect(reminderKindFor("vencido")).toBe("recordatorio_vencido");
    expect(reminderKindFor("pendiente_pago")).toBe("recordatorio_vencido");
  });

  it("never reminds al día members, members without a membership or unknown states", () => {
    expect(reminderKindFor("al_dia")).toBeNull();
    expect(reminderKindFor("sin_membresia")).toBeNull();
    expect(reminderKindFor(null)).toBeNull();
    expect(reminderKindFor(undefined)).toBeNull();
  });
});

describe("formatDayMonth", () => {
  it("writes the day and month in Spanish without the year in the current year", () => {
    expect(formatDayMonth("2026-11-10", TODAY)).toBe("10 de noviembre");
    expect(formatDayMonth("2026-01-05", TODAY)).toBe("5 de enero");
  });

  it("adds the year when it is not the current one", () => {
    expect(formatDayMonth("2027-01-05", TODAY)).toBe("5 de enero de 2027");
    expect(formatDayMonth("2025-12-31", TODAY)).toBe("31 de diciembre de 2025");
  });

  it("does not shift the day with the time zone", () => {
    expect(formatDayMonth("2026-11-01T00:00:00+00:00", TODAY)).toBe("1 de noviembre");
  });
});

describe("renderReminder", () => {
  const values = { nombre: "Brandon Cortes Grajales", plan: "Plan Full", monto: 90000, fecha: "2026-11-10" };

  it("fills the upcoming template with the first name, plan and date", () => {
    expect(renderReminder(UPCOMING, values, TODAY)).toBe(
      "Hola Brandon, tu Plan Full vence el 10 de noviembre. Recuerda renovarlo para seguir entrenando. ¡Te esperamos en Spartacus Gym!",
    );
  });

  it("formats the amount in pesos", () => {
    const text = renderReminder(OVERDUE, values, TODAY);
    expect(text).toContain("Plan Full por");
    expect(text).toMatch(/\$\s?90\.000/);
    expect(text).toContain("venció el 10 de noviembre");
  });

  it("falls back to plain words when the amount or the date is unknown", () => {
    const text = renderReminder(OVERDUE, { nombre: "Ana Gómez", plan: "Plan Pareja", monto: null, fecha: null }, TODAY);
    expect(text).toBe("Hola Ana, tu Plan Pareja por tu mensualidad venció el la fecha acordada. ¡Te esperamos en Spartacus Gym!");
  });

  it("leaves unknown placeholders untouched", () => {
    expect(renderReminder("{nombre} {otro}", values, TODAY)).toBe("Brandon {otro}");
  });
});

describe("dueDate", () => {
  it("is the next payment date when there is one", () => {
    expect(dueDate({ proximo_pago: "2026-11-10", fecha_inicio: "2026-10-10" })).toBe("2026-11-10");
  });

  it("is the membership start when nothing has been paid yet", () => {
    expect(dueDate({ proximo_pago: null, fecha_inicio: "2026-10-10" })).toBe("2026-10-10");
    expect(dueDate({ proximo_pago: null, fecha_inicio: null })).toBeNull();
  });
});

describe("reminderTemplateSchema", () => {
  it("requires {nombre}", () => {
    expect(reminderTemplateSchema.safeParse({ texto: "Tu plan vence pronto, renuévalo." }).success).toBe(false);
    expect(reminderTemplateSchema.safeParse({ texto: UPCOMING }).success).toBe(true);
  });

  it("limits the length", () => {
    expect(reminderTemplateSchema.safeParse({ texto: `{nombre} ${"a".repeat(600)}` }).success).toBe(false);
  });
});

describe("reminderLink", () => {
  it("opens the member's chat with the encoded message", () => {
    expect(reminderLink("+573207562717", "Hola Ana, ¡renueva!")).toBe(`https://wa.me/573207562717?text=${encodeURIComponent("Hola Ana, ¡renueva!")}`);
  });

  it("returns null for an invalid phone", () => {
    expect(reminderLink("123", "Hola")).toBeNull();
  });
});

describe("last reminder", () => {
  it("is null when the member was never reminded", () => {
    expect(daysSinceReminder(null, TODAY)).toBeNull();
    expect(reminderLabel(null)).toBe("Sin recordatorio enviado");
    expect(wasRemindedRecently(null)).toBe(false);
  });

  it("counts Colombia days since the reminder", () => {
    expect(daysSinceReminder("2026-11-01T15:00:00Z", TODAY)).toBe(1);
    expect(daysSinceReminder("2026-11-02T03:00:00Z", TODAY)).toBe(1);
  });

  it("labels the reminder in plain Spanish", () => {
    expect(reminderLabel(0)).toBe("Último recordatorio: hoy");
    expect(reminderLabel(1)).toBe("Último recordatorio: ayer");
    expect(reminderLabel(2)).toBe("Último recordatorio: hace 2 días");
  });

  it("mutes the button for 2 days and frees it from day 3", () => {
    expect(REMINDER_COOLDOWN_DAYS).toBe(3);
    expect(wasRemindedRecently(0)).toBe(true);
    expect(wasRemindedRecently(2)).toBe(true);
    expect(wasRemindedRecently(3)).toBe(false);
  });
});

describe("byUrgency", () => {
  const member = (nombre: string, proximo_pago: string | null, fecha_inicio: string | null = null) => ({ nombre, proximo_pago, fecha_inicio });

  it("puts the most overdue first, then the soonest due", () => {
    const rows = [member("C", "2026-11-05"), member("A", "2026-10-20"), member("B", "2026-11-02")];
    expect(rows.sort(byUrgency).map((m) => m.nombre)).toEqual(["A", "B", "C"]);
  });

  it("dates a never-paid membership by its start and sends members without any date last", () => {
    const rows = [member("Sin fecha", null), member("Pendiente", null, "2026-10-01"), member("Vencido", "2026-10-15")];
    expect(rows.sort(byUrgency).map((m) => m.nombre)).toEqual(["Pendiente", "Vencido", "Sin fecha"]);
  });

  it("breaks ties by name", () => {
    const rows = [member("Zoe", "2026-11-01"), member("Ana", "2026-11-01")];
    expect(rows.sort(byUrgency).map((m) => m.nombre)).toEqual(["Ana", "Zoe"]);
  });
});
