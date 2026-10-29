/** How often a plan lets the member train (PRD §4 M6). Shown on the website and in the panel. */

export type PlanFrequency = "todos_los_dias" | "dias_por_semana" | "horario";

/** One schedule window. `dias` uses 1 = Monday … 7 = Sunday; times are "HH:MM" or "HH:MM:SS". */
export interface PlanSchedule {
  dias: number[];
  hora_inicio: string;
  hora_fin: string;
}

export interface PlanFrequencyInput {
  frecuencia: PlanFrequency;
  dias_por_semana: number | null;
  horarios: PlanSchedule[];
}

export const FREQUENCY_LABEL: Record<PlanFrequency, string> = {
  todos_los_dias: "Todos los días",
  dias_por_semana: "Días por semana",
  horario: "Horario especial",
};

export const DAY_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;

/** Sorted, deduplicated and limited to 1–7. */
export function cleanDays(days: readonly number[]): number[] {
  return [...new Set(days.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort((a, b) => a - b);
}

/** [1,2,3,4,5] → "Lun–Vie"; [1,3] → "Lun, Mié"; [1,2,3,4,5,7] → "Lun–Vie, Dom"; all seven → "Todos los días". */
export function formatDays(days: readonly number[]): string {
  const sorted = cleanDays(days);
  if (sorted.length === 7) return "Todos los días";

  const runs: number[][] = [];
  for (const day of sorted) {
    const last = runs.at(-1);
    if (last && day === last.at(-1)! + 1) last.push(day);
    else runs.push([day]);
  }
  return runs
    .flatMap((run) =>
      run.length >= 3 ? [`${DAY_SHORT[run[0] - 1]}–${DAY_SHORT[run.at(-1)! - 1]}`] : run.map((d) => DAY_SHORT[d - 1]),
    )
    .join(", ");
}

function parseTime(time: string): { hour12: number; minutes: string; period: "a. m." | "p. m." } {
  const [h, m] = time.split(":");
  const hour = Number(h);
  return { hour12: hour % 12 === 0 ? 12 : hour % 12, minutes: m ?? "00", period: hour < 12 ? "a. m." : "p. m." };
}

/** ("05:00", "08:00") → "5:00–8:00 a. m."; ("05:00", "13:00") → "5:00 a. m.–1:00 p. m.". */
export function formatTimeRange(start: string, end: string): string {
  const from = parseTime(start);
  const to = parseTime(end);
  const fromText = `${from.hour12}:${from.minutes}`;
  const toText = `${to.hour12}:${to.minutes}`;
  return from.period === to.period ? `${fromText}–${toText} ${to.period}` : `${fromText} ${from.period}–${toText} ${to.period}`;
}

export function formatSchedule(schedule: PlanSchedule): string {
  return `${formatDays(schedule.dias)} · ${formatTimeRange(schedule.hora_inicio, schedule.hora_fin)}`;
}

/** The text shown on the website and in the panel: "Todos los días", "3 días por semana", "Lun–Vie · 5:00–8:00 a. m.". */
export function frequencyText({ frecuencia, dias_por_semana, horarios }: PlanFrequencyInput): string {
  const perWeek = dias_por_semana ? `${dias_por_semana} ${dias_por_semana === 1 ? "día" : "días"} por semana` : null;

  if (frecuencia === "todos_los_dias") return FREQUENCY_LABEL.todos_los_dias;
  if (frecuencia === "dias_por_semana") return perWeek ?? FREQUENCY_LABEL.dias_por_semana;

  const windows = horarios.map(formatSchedule).join("; ");
  if (!windows) return perWeek ?? FREQUENCY_LABEL.horario;
  return perWeek ? `${perWeek} · ${windows}` : windows;
}

/** 1 → "mes", 3 → "3 meses": the period one payment covers, for "$ 90.000 / mes". */
export function durationLabel(months: number): string {
  return months === 1 ? "mes" : `${months} meses`;
}
